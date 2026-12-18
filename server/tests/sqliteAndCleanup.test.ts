import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import { type AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { io as ioc, type Socket as ClientSocket } from 'socket.io-client';
import { afterEach, describe, expect, it } from 'vitest';
import { type AppServerBundle, createAppServer } from '../src/app.js';
import { DataStore } from '../src/repositories/dataStore.js';
import type { PublicRoomSnapshot, WordChoice } from '../src/types.js';

function waitForEvent<T = unknown>(socket: ClientSocket, event: string, timeoutMs = 4000): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`Timeout waiting for "${event}"`)), timeoutMs);
    socket.once(event, (data: T) => {
      clearTimeout(t);
      resolve(data);
    });
  });
}

function emitAck<T = Record<string, unknown>>(
  socket: ClientSocket,
  event: string,
  payload: unknown = {},
): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`Ack timeout for ${event}`)), 4000);
    socket.emit(event, payload, (res: T) => {
      clearTimeout(t);
      resolve(res);
    });
  });
}

describe('Server WAL SQLite Storage & Post-Game Transient Player Cleanup', () => {
  const tempDirs: string[] = [];
  const storesToClose: DataStore[] = [];
  let bundle: AppServerBundle | null = null;
  const openClients: ClientSocket[] = [];

  afterEach(async () => {
    for (const s of openClients) {
      s.disconnect();
    }
    openClients.length = 0;

    if (bundle) {
      await bundle.closeAll();
      bundle = null;
    }

    for (const st of storesToClose) {
      st.close();
    }
    storesToClose.length = 0;

    for (const dir of tempDirs) {
      await fs.rm(dir, { recursive: true, force: true });
    }
    tempDirs.length = 0;
  });

  it('persists wordbank and admin config in WAL SQLite while keeping finished players/games ephemeral', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'aankibuki-sqlite-'));
    tempDirs.push(tmpDir);
    const sqliteFile = path.join(tmpDir, 'test.sqlite');

    const store1 = new DataStore();
    storesToClose.push(store1);
    await store1.init({ localFilePath: sqliteFile, skipMongo: true });

    expect(store1.getSqlitePath()).toBe(sqliteFile);
    expect(fsSync.existsSync(sqliteFile)).toBe(true);

    const added = store1.addWordCandidate({
      word: 'Bhapa Ilisher Peti',
      alternatives: ['Ilisher Peti'],
      category: 'Bengali Food',
      difficulty: 'medium',
      region: 'Both',
      source: 'custom',
      approved: true,
      confidence: 1,
    });
    expect(added.valid).toBe(true);
    expect(added.entry).toBeDefined();

    store1.addBannedTerm('spamtermx');
    store1.updateEngineConfig({ recentWordCooldownMinutes: 37 });

    // Record transient gameplay state that must NOT remain persisted in server SQLite
    store1.upsertPlayer({
      playerId: 'transient-guest-1',
      nickname: 'GuestRohan',
      avatar: { presetId: 'baul', bgColor: '#F59E0B', accentColor: '#D93829', accessory: 'none' },
      isGuest: true,
      online: true,
      statistics: {
        gamesPlayed: 1,
        gamesWon: 1,
        totalPoints: 250,
        correctGuesses: 3,
        drawingsCompleted: 1,
        recentWordIds: [added.entry!.wordId],
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    store1.saveGameHistory({
      id: 'game-ephemeral-1',
      roomId: 'room-ephemeral-1',
      roomCode: 'AB12CD',
      players: [],
      rounds: 2,
      winnerId: 'transient-guest-1',
      winnerNickname: 'GuestRohan',
      createdAt: new Date().toISOString(),
    });

    await store1.persistNow();
    store1.close();

    // Reboot new DataStore from same SQLite database
    const store2 = new DataStore();
    storesToClose.push(store2);
    await store2.init({ localFilePath: sqliteFile, skipMongo: true });

    const persistedWord = store2.getWordById(added.entry!.wordId);
    expect(persistedWord?.canonicalWord).toBe('Bhapa Ilisher Peti');
    expect(store2.getBannedTerms()).toContain('spamtermx');
    expect(store2.getEngineConfig().recentWordCooldownMinutes).toBe(37);

    // Players and completed games are ephemeral (never saved to server SQLite)
    expect(store2.listPlayers()).toHaveLength(0);
    expect(store2.getPlayer('transient-guest-1')).toBeUndefined();
    expect(store2.getGameHistory()).toHaveLength(0);
  });

  it('migrates legacy local-store.json words into SQLite while discarding stale finished players', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'aankibuki-migrate-'));
    tempDirs.push(tmpDir);
    const jsonPath = path.join(tmpDir, 'local-store.json');

    await fs.writeFile(
      jsonPath,
      JSON.stringify({
        words: [
          {
            wordId: 'legacy-word-1',
            canonicalWord: 'Pukur Parer Adda',
            canonicalKey: 'pukur parer adda',
            alternatives: [],
            category: 'Everyday Life',
            difficulty: 'easy',
            region: 'Both',
            source: 'custom',
            approvalStatus: 'approved',
            enabled: true,
            confidence: 1,
            usageCount: 4,
            lastUsedAt: null,
            createdAt: new Date().toISOString(),
          },
        ],
        bannedTerms: ['legacyban'],
        players: [
          {
            playerId: 'old-player-99',
            nickname: 'OldPlayer',
            avatar: { presetId: 'tiger', bgColor: '#000', accentColor: '#fff', accessory: 'none' },
            isGuest: true,
            online: false,
            statistics: {
              gamesPlayed: 5,
              gamesWon: 2,
              totalPoints: 900,
              correctGuesses: 8,
              drawingsCompleted: 3,
              recentWordIds: [],
            },
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        ],
        gameHistory: [
          {
            id: 'old-game-1',
            roomId: 'r-old',
            roomCode: 'OLD99',
            players: [],
            rounds: 3,
            winnerId: null,
            winnerNickname: null,
            createdAt: new Date().toISOString(),
          },
        ],
      }),
      'utf8',
    );

    const store = new DataStore();
    storesToClose.push(store);
    await store.init({ localFilePath: jsonPath, skipMongo: true });

    const expectedSqlite = path.join(tmpDir, 'local-store.sqlite');
    expect(store.getSqlitePath()).toBe(expectedSqlite);
    expect(fsSync.existsSync(expectedSqlite)).toBe(true);
    expect(store.getWordById('legacy-word-1')?.canonicalWord).toBe('Pukur Parer Adda');
    expect(store.getBannedTerms()).toContain('legacyban');
    expect(store.listPlayers()).toHaveLength(0);
    expect(store.getGameHistory()).toHaveLength(0);
  });

  it('destroys finished rooms and prunes all transient players when game ends and players disconnect', async () => {
    const store = new DataStore();
    storesToClose.push(store);
    await store.init({ skipMongo: true, skipDiskPersist: true });

    bundle = createAppServer({
      disableRateLimit: true,
      gameManagerOptions: {
        store,
        pickTimeoutMs: 1500,
        roundEndDelayMs: 25,
        disconnectGraceMs: 2000,
        tickIntervalMs: 20,
        finishedRoomTtlMs: 5000,
      },
    });

    await new Promise<void>((resolve) => bundle!.httpServer.listen(0, resolve));
    const port = (bundle.httpServer.address() as AddressInfo).port;
    const serverUrl = `http://127.0.0.1:${port}`;

    const connectClient = async () => {
      const client = ioc(serverUrl, { transports: ['websocket'], forceNew: true });
      openClients.push(client);
      await waitForEvent(client, 'connect');
      return client;
    };

    const p1 = await connectClient();
    const p2 = await connectClient();

    const created = await emitAck<{ ok: boolean; room: PublicRoomSnapshot; playerId: string }>(
      p1,
      'create_room',
      { nickname: 'HostOne', isPublic: false, settings: { rounds: 2, drawTime: 90 } },
    );
    expect(created.ok).toBe(true);
    const roomCode = created.room.roomCode;

    const joined = await emitAck<{ ok: boolean; playerId: string }>(p2, 'join_room', {
      roomCode,
      nickname: 'GuestTwo',
    });
    expect(joined.ok).toBe(true);
    expect(store.getTotalPlayerCount()).toBe(2);

    const finishedPromise = waitForEvent<{ room: PublicRoomSnapshot }>(p1, 'game_finished', 5000);

    // Register a turn loop handler for 2 players x 2 rounds = 4 turns
    const handleWordChoices = (drawer: ClientSocket, guesser: ClientSocket) => {
      drawer.on('word_choices', async (payload: { choices: WordChoice[] }) => {
        const chosen = payload.choices[0]!;
        const roundStart = waitForEvent(guesser, 'round_started', 3000);
        await emitAck(drawer, 'select_word', { wordId: chosen.wordId });
        await roundStart;
        await emitAck(guesser, 'submit_guess', { text: chosen.word });
      });
    };
    handleWordChoices(p1, p2);
    handleWordChoices(p2, p1);

    const startRes = await emitAck<{ ok: boolean }>(p1, 'start_game');
    expect(startRes.ok).toBe(true);

    const finishedPayload = await finishedPromise;
    expect(finishedPayload.room.status).toBe('finished');
    expect(bundle.gameManager.getRoomByCode(roomCode)).not.toBeNull();

    // Once all players disconnect after the game finishes, room & players are pruned immediately
    p1.disconnect();
    p2.disconnect();
    await new Promise((r) => setTimeout(r, 80));

    expect(bundle.gameManager.getRoomByCode(roomCode)).toBeNull();
    expect(store.getTotalPlayerCount()).toBe(0);
    expect(store.listPlayers()).toHaveLength(0);
  });

  it('auto-destroys idle finished rooms after finishedRoomTtlMs and prunes their players', async () => {
    const store = new DataStore();
    storesToClose.push(store);
    await store.init({ skipMongo: true, skipDiskPersist: true });

    bundle = createAppServer({
      disableRateLimit: true,
      gameManagerOptions: {
        store,
        pickTimeoutMs: 1500,
        roundEndDelayMs: 25,
        disconnectGraceMs: 2000,
        tickIntervalMs: 20,
        finishedRoomTtlMs: 110,
      },
    });

    await new Promise<void>((resolve) => bundle!.httpServer.listen(0, resolve));
    const port = (bundle.httpServer.address() as AddressInfo).port;
    const serverUrl = `http://127.0.0.1:${port}`;

    const connectClient = async () => {
      const client = ioc(serverUrl, { transports: ['websocket'], forceNew: true });
      openClients.push(client);
      await waitForEvent(client, 'connect');
      return client;
    };

    const p1 = await connectClient();
    const p2 = await connectClient();

    const created = await emitAck<{ ok: boolean; room: PublicRoomSnapshot }>(p1, 'create_room', {
      nickname: 'TtlHost',
      isPublic: false,
      settings: { rounds: 2, drawTime: 90 },
    });
    const roomCode = created.room.roomCode;
    await emitAck(p2, 'join_room', { roomCode, nickname: 'TtlGuest' });

    const finishedPromise = waitForEvent<{ room: PublicRoomSnapshot }>(p1, 'game_finished', 5000);
    const wire = (drawer: ClientSocket, guesser: ClientSocket) => {
      drawer.on('word_choices', async (payload: { choices: WordChoice[] }) => {
        const chosen = payload.choices[0]!;
        const started = waitForEvent(guesser, 'round_started', 3000);
        await emitAck(drawer, 'select_word', { wordId: chosen.wordId });
        await started;
        await emitAck(guesser, 'submit_guess', { text: chosen.word });
      });
    };
    wire(p1, p2);
    wire(p2, p1);

    await emitAck(p1, 'start_game');
    await finishedPromise;

    expect(bundle.gameManager.getRoomByCode(roomCode)).not.toBeNull();
    expect(store.getTotalPlayerCount()).toBe(2);

    // Wait past finishedRoomTtlMs (110ms) even while tabs sit on podium
    await new Promise((r) => setTimeout(r, 220));
    expect(bundle.gameManager.getRoomByCode(roomCode)).toBeNull();
    expect(store.getTotalPlayerCount()).toBe(0);
  });
});
