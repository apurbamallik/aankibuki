/// <reference lib="webworker" />
import initSqlJs, { type Database, type SqlValue } from 'sql.js';

export interface SqliteChatRow {
  id: string;
  roomCode: string;
  playerId: string;
  nickname: string;
  text: string;
  type: 'chat' | 'guess_close' | 'correct' | 'system' | 'like' | 'dislike';
  targetPlayerId?: string;
  createdAt: number;
}

export interface SqliteGameRow {
  id: string;
  roomCode: string;
  myScore: number;
  winnerNickname: string | null;
  rounds: number;
  endedAt: number;
}

type WorkerRequest =
  | { reqId: number; type: 'INIT' }
  | { reqId: number; type: 'APPEND_CHATS'; rows: SqliteChatRow[] }
  | { reqId: number; type: 'GET_ROOM_CHAT'; roomCode: string; limit?: number }
  | { reqId: number; type: 'SAVE_GAME'; game: SqliteGameRow }
  | { reqId: number; type: 'CLEAR_CHAT'; roomCode?: string }
  | { reqId: number; type: 'GET_STATS' }
  | { reqId: number; type: 'FLUSH' };

const IDB_NAME = 'aankibuki_phone_sqlite_v1';
const IDB_STORE = 'snapshots';
const IDB_KEY = 'main';
const MAX_MESSAGES_PER_ROOM = 350;
const MAX_MESSAGES_TOTAL = 2500;
const MAX_GAMES_KEPT = 100;

let db: Database | null = null;
let readyPromise: Promise<Database> | null = null;
let persistTimer: ReturnType<typeof setTimeout> | null = null;
let persistInFlight = false;
let needsFollowupPersist = false;
let dirty = false;
let opsSincePrune = 0;

function openSnapshotDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const idb = req.result;
      if (!idb.objectStoreNames.contains(IDB_STORE)) {
        idb.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function readSnapshotBytes(): Promise<Uint8Array | null> {
  try {
    const idb = await openSnapshotDb();
    return await new Promise<Uint8Array | null>((resolve) => {
      const tx = idb.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = () => {
        const val = req.result;
        idb.close();
        if (val instanceof Uint8Array) resolve(val);
        else if (val instanceof ArrayBuffer) resolve(new Uint8Array(val));
        else resolve(null);
      };
      req.onerror = () => {
        idb.close();
        resolve(null);
      };
    });
  } catch {
    return null;
  }
}

async function writeSnapshotBytes(bytes: Uint8Array): Promise<void> {
  try {
    const idb = await openSnapshotDb();
    await new Promise<void>((resolve) => {
      const tx = idb.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(bytes, IDB_KEY);
      tx.oncomplete = () => {
        idb.close();
        resolve();
      };
      tx.onerror = () => {
        idb.close();
        resolve();
      };
    });
  } catch {
    // Ignore storage quota errors cleanly so chat never stalls
  }
}

function ensureSchema(database: Database): void {
  database.run(`
    CREATE TABLE IF NOT EXISTS chat_messages (
      id TEXT PRIMARY KEY,
      room_code TEXT NOT NULL,
      player_id TEXT NOT NULL,
      nickname TEXT NOT NULL,
      text TEXT NOT NULL,
      type TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_chat_room_time
      ON chat_messages (room_code, created_at DESC);

    CREATE TABLE IF NOT EXISTS local_games (
      id TEXT PRIMARY KEY,
      room_code TEXT NOT NULL,
      my_score INTEGER NOT NULL,
      winner_nickname TEXT,
      rounds INTEGER NOT NULL,
      ended_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_games_ended
      ON local_games (ended_at DESC);
  `);
  const columns = database.exec('PRAGMA table_info(chat_messages)')[0]?.values ?? [];
  if (!columns.some((column) => column[1] === 'target_player_id')) {
    database.run('ALTER TABLE chat_messages ADD COLUMN target_player_id TEXT');
  }
}

async function initDatabase(): Promise<Database> {
  if (db) return db;
  if (readyPromise) return readyPromise;

  readyPromise = (async () => {
    const SQL = await initSqlJs({
      locateFile: () => '/sql-wasm-browser.wasm',
    });
    const saved = await readSnapshotBytes();
    const instance = saved ? new SQL.Database(saved) : new SQL.Database();
    ensureSchema(instance);
    db = instance;
    return instance;
  })();

  return readyPromise;
}

async function persistNow(): Promise<void> {
  if (!db || !dirty) return;
  if (persistInFlight) {
    needsFollowupPersist = true;
    return;
  }
  persistInFlight = true;
  try {
    do {
      needsFollowupPersist = false;
      if (!dirty) break;
      dirty = false;
      const bytes = db.export();
      await writeSnapshotBytes(bytes);
    } while (needsFollowupPersist && dirty);
  } finally {
    persistInFlight = false;
  }
}

function schedulePersist(delayMs = 650): void {
  dirty = true;
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    void persistNow();
  }, delayMs);
}

function pruneOldRows(database: Database, touchedRooms: Set<string>): void {
  for (const roomCode of touchedRooms) {
    database.run(
      `DELETE FROM chat_messages
       WHERE room_code = ?
         AND id NOT IN (
           SELECT id FROM chat_messages
           WHERE room_code = ?
           ORDER BY created_at DESC
           LIMIT ?
         )`,
      [roomCode, roomCode, MAX_MESSAGES_PER_ROOM],
    );
  }

  opsSincePrune++;
  if (opsSincePrune >= 8) {
    opsSincePrune = 0;
    database.run(
      `DELETE FROM chat_messages
       WHERE id NOT IN (
         SELECT id FROM chat_messages ORDER BY created_at DESC LIMIT ?
       )`,
      [MAX_MESSAGES_TOTAL],
    );
    database.run(
      `DELETE FROM local_games
       WHERE id NOT IN (
         SELECT id FROM local_games ORDER BY ended_at DESC LIMIT ?
       )`,
      [MAX_GAMES_KEPT],
    );
  }
}

function appendChats(database: Database, rows: SqliteChatRow[]): void {
  if (rows.length === 0) return;
  const touchedRooms = new Set<string>();
  const stmt = database.prepare(
    `INSERT OR IGNORE INTO chat_messages (id, room_code, player_id, nickname, text, type, created_at, target_player_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  );

  database.run('BEGIN TRANSACTION');
  try {
    for (const r of rows) {
      stmt.run([r.id, r.roomCode, r.playerId, r.nickname, r.text, r.type, r.createdAt, r.targetPlayerId ?? null]);
      touchedRooms.add(r.roomCode);
    }
    pruneOldRows(database, touchedRooms);
    database.run('COMMIT');
  } catch (err) {
    try {
      database.run('ROLLBACK');
    } catch {
      // ignore
    }
    throw err;
  } finally {
    stmt.free();
  }

  schedulePersist();
}

function getRoomChat(database: Database, roomCode: string, limit = 150): SqliteChatRow[] {
  const stmt = database.prepare(
    `SELECT id, room_code, player_id, nickname, text, type, created_at, target_player_id
     FROM chat_messages
     WHERE room_code = ?
     ORDER BY created_at DESC
     LIMIT ?`,
  );
  const out: SqliteChatRow[] = [];
  try {
    stmt.bind([roomCode, Math.max(1, Math.min(limit, 500))]);
    while (stmt.step()) {
      const row = stmt.get();
      out.push({
        id: String(row[0] ?? ''),
        roomCode: String(row[1] ?? roomCode),
        playerId: String(row[2] ?? ''),
        nickname: String(row[3] ?? ''),
        text: String(row[4] ?? ''),
        type: (String(row[5] ?? 'chat') as SqliteChatRow['type']),
        createdAt: Number(row[6] ?? 0),
        targetPlayerId: row[7] == null ? undefined : String(row[7]),
      });
    }
  } finally {
    stmt.free();
  }
  return out.reverse();
}

function saveGame(database: Database, game: SqliteGameRow): void {
  database.run(
    `INSERT OR REPLACE INTO local_games (id, room_code, my_score, winner_nickname, rounds, ended_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [game.id, game.roomCode, game.myScore, game.winnerNickname, game.rounds, game.endedAt],
  );
  schedulePersist();
}

function queryScalarInt(database: Database, sql: string): number {
  const res = database.exec(sql);
  const val: SqlValue | undefined = res[0]?.values[0]?.[0];
  return typeof val === 'number' ? val : Number(val ?? 0);
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;
  try {
    const database = await initDatabase();
    switch (msg.type) {
      case 'INIT':
        self.postMessage({ reqId: msg.reqId, ok: true, result: { ready: true } });
        break;
      case 'APPEND_CHATS':
        appendChats(database, msg.rows);
        self.postMessage({ reqId: msg.reqId, ok: true, result: msg.rows.length });
        break;
      case 'GET_ROOM_CHAT':
        self.postMessage({
          reqId: msg.reqId,
          ok: true,
          result: getRoomChat(database, msg.roomCode, msg.limit),
        });
        break;
      case 'SAVE_GAME':
        saveGame(database, msg.game);
        self.postMessage({ reqId: msg.reqId, ok: true, result: true });
        break;
      case 'CLEAR_CHAT':
        if (msg.roomCode) {
          database.run('DELETE FROM chat_messages WHERE room_code = ?', [msg.roomCode]);
        } else {
          database.run('DELETE FROM chat_messages');
        }
        schedulePersist(50);
        self.postMessage({ reqId: msg.reqId, ok: true, result: true });
        break;
      case 'GET_STATS':
        self.postMessage({
          reqId: msg.reqId,
          ok: true,
          result: {
            ready: true,
            chatCount: queryScalarInt(database, 'SELECT COUNT(*) FROM chat_messages'),
            gamesCount: queryScalarInt(database, 'SELECT COUNT(*) FROM local_games'),
            engine: 'sqlite-wasm',
          },
        });
        break;
      case 'FLUSH':
        if (persistTimer) {
          clearTimeout(persistTimer);
          persistTimer = null;
        }
        await persistNow();
        self.postMessage({ reqId: msg.reqId, ok: true, result: true });
        break;
    }
  } catch (err) {
    self.postMessage({
      reqId: msg.reqId,
      ok: false,
      error: err instanceof Error ? err.message : 'SQLite worker error',
    });
  }
};
