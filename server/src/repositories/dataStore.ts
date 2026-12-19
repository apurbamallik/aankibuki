import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import type { DatabaseSync, StatementSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const nodeRequire = createRequire(import.meta.url);
function loadNodeSqlite(): typeof import('node:sqlite') | null {
  try {
    return nodeRequire('node:sqlite') as typeof import('node:sqlite');
  } catch {
    return null;
  }
}
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { connectDatabases, isMongoReady } from '../config/db.js';
import { env } from '../config/env.js';
import { buildCuratedWordDatabase } from '../data/seedCatalog.js';
import {
  AdminUserModel,
  DrawingLikeModel,
  DiscoveryLogModel,
  GameHistoryModel,
  PlayerModel,
  WordModel,
  WordUsageHistoryModel,
} from '../models/schemas.js';
import {
  AdminUserRecord,
  ApprovalStatus,
  Difficulty,
  DiscoveryRunLog,
  GameHistoryRecord,
  PlayerRecord,
  Region,
  WordCategory,
  WordEngineAdminConfig,
  WordEntry,
  WordUsageHistoryRecord,
} from '../types.js';
import {
  canonicalKey,
  countWordCharacters,
  isProfaneOrInvalid,
  MAX_WORD_CHARACTERS,
  normalizeText,
} from '../utils/wordNormalize.js';
import { isWellKnownCandidateShape } from '../word-discovery/wellKnownFilter.js';
import { CandidateWordInput, validateAndBuildWord } from '../word-engine/wordValidator.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_LEGACY_JSON_PATH = path.resolve(__dirname, '../../data/local-store.json');
const DEFAULT_SQLITE_PATH = path.resolve(__dirname, '../../data/aankibuki.sqlite');

export interface ErrorLogEntry {
  id: string;
  timestamp: string;
  scope: string;
  message: string;
}

export interface DrawingLikeInput {
  drawingId: string;
  roomId: string;
  roomCode: string;
  round: number;
  turnIndex: number;
  drawerPlayerId: string;
  playerId: string;
  nickname: string;
}

export interface DrawingLikeSummary {
  liked: boolean;
  disliked: boolean;
  reacted: boolean;
  totalLikes: number;
  totalDislikes: number;
  changed: boolean;
}

interface LegacySnapshot {
  words?: WordEntry[];
  adminUsers?: AdminUserRecord[];
  bannedTerms?: string[];
  discoveryLogs?: DiscoveryRunLog[];
  discoveryCursors?: Record<string, string>;
  engineConfig?: WordEngineAdminConfig;
}

interface SqliteStatements {
  upsertWord: StatementSync;
  deleteWord: StatementSync;
  bumpWordUsage: StatementSync;
  upsertAdmin: StatementSync;
  insertBanned: StatementSync;
  deleteBanned: StatementSync;
  insertDiscoveryLog: StatementSync;
  pruneDiscoveryLogs: StatementSync;
  setKv: StatementSync;
}

export interface WordQueryFilter {
  search?: string;
  category?: WordCategory | 'all';
  difficulty?: Difficulty | 'all';
  region?: Region | 'all';
  approvalStatus?: ApprovalStatus | 'all';
  enabled?: boolean | 'all';
  limit?: number;
  offset?: number;
}

const MAX_USAGE_HISTORY = 5000;
const MAX_GAME_HISTORY = 50;
const MAX_DISCOVERY_LOGS = 200;
const MAX_ERROR_LOGS = 300;
const MAX_PLAYER_RECENT_WORDS = 120;

export class DataStore {
  private words = new Map<string, WordEntry>();
  private keyToWordId = new Map<string, string>();
  private approvedCache: WordEntry[] | null = null;
  private categoryPoolCache = new Map<string, WordEntry[]>();

  // Transient runtime state: active guest players, in-memory cooldowns, and session diagnostics.
  // Finished players, games, and room chat are intentionally NOT stored on server SQLite.
  private players = new Map<string, PlayerRecord>();
  private wordUsageHistory: WordUsageHistoryRecord[] = [];
  private gameHistory: GameHistoryRecord[] = [];
  private adminUsers = new Map<string, AdminUserRecord>();
  private bannedTerms = new Set<string>();
  private discoveryLogs: DiscoveryRunLog[] = [];
  private discoveryCursors: Record<string, string> = {};
  private errorLogs: ErrorLogEntry[] = [];
  private volatileDrawingLikes = new Map<string, Map<string, DrawingLikeInput & { createdAt: string; liked: boolean }>>();

  private engineConfig: WordEngineAdminConfig = {
    noRepeatWithinRoom: true,
    recentWordCooldownMinutes: env.wordCooldownMinutes,
    playerHistoryDurationHours: 24,
    globalRotationEnabled: true,
    minAvailableWordPool: 30,
    maxWordsPerCategory: 0, // 0 = unlimited words
    autoApproveValidatedDiscovery: false,
    discoveryIntervalMinutes: 60,
  };

  private sqlitePath = DEFAULT_SQLITE_PATH;
  private legacyJsonPath = DEFAULT_LEGACY_JSON_PATH;
  private sqliteDb: DatabaseSync | null = null;
  private sqliteStmts: SqliteStatements | null = null;
  private initialized = false;
  private skipDiskPersist = false;

  async init(options?: {
    localFilePath?: string;
    skipMongo?: boolean;
    skipDiskPersist?: boolean;
  }): Promise<void> {
    this.close();
    this.words.clear();
    this.keyToWordId.clear();
    this.players.clear();
    this.wordUsageHistory = [];
    this.gameHistory = [];
    this.adminUsers.clear();
    this.bannedTerms.clear();
    this.discoveryLogs = [];
    this.discoveryCursors = {};
    this.errorLogs = [];
    this.volatileDrawingLikes.clear();
    this.invalidateWordCaches();

    if (options?.localFilePath) {
      if (/\.json$/i.test(options.localFilePath)) {
        this.legacyJsonPath = options.localFilePath;
        this.sqlitePath = options.localFilePath.replace(/\.json$/i, '.sqlite');
      } else {
        this.sqlitePath = options.localFilePath;
        this.legacyJsonPath = path.join(path.dirname(options.localFilePath), 'local-store.json');
      }
    } else {
      this.sqlitePath = DEFAULT_SQLITE_PATH;
      this.legacyJsonPath = DEFAULT_LEGACY_JSON_PATH;
    }

    this.skipDiskPersist = options?.skipDiskPersist ?? false;
    this.engineConfig = {
      noRepeatWithinRoom: true,
      recentWordCooldownMinutes: env.wordCooldownMinutes,
      playerHistoryDurationHours: 24,
      globalRotationEnabled: true,
      minAvailableWordPool: 30,
      maxWordsPerCategory: 0,
      autoApproveValidatedDiscovery: false,
      discoveryIntervalMinutes: 60,
    };

    const { mongo } = await connectDatabases(options?.skipMongo ?? false);
    if (mongo) {
      await DrawingLikeModel.createIndexes();
      await this.loadFromMongo();
      this.promoteLongWordsToHard();
      this.purgeUnverifiedOnlineWords();
    } else if (!this.skipDiskPersist) {
      await this.loadFromDisk();
      this.promoteLongWordsToHard();
      this.purgeUnverifiedOnlineWords();
    }

    await this.ensureSeededWords();
    await this.ensureDefaultAdmin();

    if (!this.skipDiskPersist && !mongo) {
      this.syncMetaKv('engine_config', this.engineConfig);
      this.syncMetaKv('discovery_cursors', this.discoveryCursors);
    }
    this.initialized = true;
  }

  close(): void {
    this.sqliteStmts = null;
    if (this.sqliteDb) {
      try {
        this.sqliteDb.close();
      } catch {
        // ignore close error on shutdown
      }
      this.sqliteDb = null;
    }
  }

  getSqlitePath(): string | null {
    return this.sqliteDb ? this.sqlitePath : null;
  }

  async setDrawingReaction(input: DrawingLikeInput, liked: boolean): Promise<DrawingLikeSummary> {
    const filter = { drawingId: input.drawingId, userId: input.playerId };
    if (isMongoReady()) {
      let changed = false;
      try {
        const result = await DrawingLikeModel.updateOne(filter, {
          $setOnInsert: {
            id: uuidv4(),
            ...input,
            userId: input.playerId,
            liked,
            createdAt: new Date(),
          },
        }, { upsert: true });
        changed = result.upsertedCount > 0;
      } catch (error) {
        if ((error as { code?: number })?.code !== 11000) throw error;
        // A concurrent request inserted the unique drawing/user pair first.
      }
      const [totalLikes, totalDislikes, existing] = await Promise.all([
        DrawingLikeModel.countDocuments({ drawingId: input.drawingId, liked: true }),
        DrawingLikeModel.countDocuments({ drawingId: input.drawingId, liked: false }),
        DrawingLikeModel.findOne(filter).select('liked').lean(),
      ]);
      const reacted = Boolean(existing);
      const stateLiked = reacted && Boolean((existing as { liked?: boolean }).liked);
      return { liked: stateLiked, disliked: reacted && !stateLiked, reacted, totalLikes, totalDislikes, changed };
    }

    if (this.sqliteDb) {
      const db = this.sqliteDb;
      db.exec('BEGIN IMMEDIATE');
      try {
        const existing = db.prepare('SELECT liked FROM drawing_likes WHERE drawing_id = ? AND player_id = ?')
          .get(input.drawingId, input.playerId);
        let changed = false;
        if (liked && !existing) {
          db.prepare(`INSERT OR IGNORE INTO drawing_likes (
            id, drawing_id, player_id, room_id, room_code, round, turn_index,
            drawer_player_id, nickname, created_at, liked
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
            .run(uuidv4(), input.drawingId, input.playerId, input.roomId, input.roomCode,
              input.round, input.turnIndex, input.drawerPlayerId, input.nickname, new Date().toISOString(), 1);
          changed = true;
        } else if (!liked && !existing) {
          db.prepare(`INSERT OR IGNORE INTO drawing_likes (
            id, drawing_id, player_id, room_id, room_code, round, turn_index,
            drawer_player_id, nickname, created_at, liked
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
            .run(uuidv4(), input.drawingId, input.playerId, input.roomId, input.roomCode,
              input.round, input.turnIndex, input.drawerPlayerId, input.nickname, new Date().toISOString(), 0);
          changed = true;
        }
        const totalLikes = Number(db.prepare('SELECT COUNT(*) AS count FROM drawing_likes WHERE drawing_id = ? AND liked = 1')
          .get(input.drawingId)?.count ?? 0);
        const totalDislikes = Number(db.prepare('SELECT COUNT(*) AS count FROM drawing_likes WHERE drawing_id = ? AND liked = 0')
          .get(input.drawingId)?.count ?? 0);
        const current = db.prepare('SELECT liked FROM drawing_likes WHERE drawing_id = ? AND player_id = ?')
          .get(input.drawingId, input.playerId);
        db.exec('COMMIT');
        const reacted = Boolean(current);
        const stateLiked = reacted && Boolean((current as { liked?: number }).liked);
        return { liked: stateLiked, disliked: reacted && !stateLiked, reacted, totalLikes, totalDislikes, changed };
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    }

    let drawingLikes = this.volatileDrawingLikes.get(input.drawingId);
    if (!drawingLikes) {
      drawingLikes = new Map();
      this.volatileDrawingLikes.set(input.drawingId, drawingLikes);
    }
    const existed = drawingLikes.get(input.playerId);
    if (!existed) drawingLikes.set(input.playerId, { ...input, createdAt: new Date().toISOString(), liked });
    const reactions = [...drawingLikes.values()];
    return {
      liked: existed?.liked ?? liked,
      disliked: existed ? !existed.liked : !liked,
      reacted: true,
      totalLikes: reactions.filter((reaction) => reaction.liked).length,
      totalDislikes: reactions.filter((reaction) => !reaction.liked).length,
      changed: !existed,
    };
  }

  async getDrawingLikeSummary(drawingId: string, playerId: string): Promise<DrawingLikeSummary> {
    if (isMongoReady()) {
      const filter = { drawingId, userId: playerId };
      const [totalLikes, totalDislikes, existing] = await Promise.all([
        DrawingLikeModel.countDocuments({ drawingId, liked: true }),
        DrawingLikeModel.countDocuments({ drawingId, liked: false }),
        DrawingLikeModel.findOne(filter).select('liked').lean(),
      ]);
      const reacted = Boolean(existing);
      const liked = reacted && Boolean((existing as { liked?: boolean }).liked);
      return { liked, disliked: reacted && !liked, reacted, totalLikes, totalDislikes, changed: false };
    }
    if (this.sqliteDb) {
      const totalLikes = Number(this.sqliteDb.prepare('SELECT COUNT(*) AS count FROM drawing_likes WHERE drawing_id = ? AND liked = 1')
        .get(drawingId)?.count ?? 0);
      const totalDislikes = Number(this.sqliteDb.prepare('SELECT COUNT(*) AS count FROM drawing_likes WHERE drawing_id = ? AND liked = 0')
        .get(drawingId)?.count ?? 0);
      const existing = this.sqliteDb.prepare('SELECT liked FROM drawing_likes WHERE drawing_id = ? AND player_id = ?')
        .get(drawingId, playerId);
      const reacted = Boolean(existing);
      const liked = reacted && Boolean((existing as { liked?: number }).liked);
      return { liked, disliked: reacted && !liked, reacted, totalLikes, totalDislikes, changed: false };
    }
    const drawingLikes = this.volatileDrawingLikes.get(drawingId);
    const existing = drawingLikes?.get(playerId);
    const reactions = [...(drawingLikes?.values() ?? [])];
    return {
      liked: existing?.liked ?? false,
      disliked: existing ? !existing.liked : false,
      reacted: Boolean(existing),
      totalLikes: reactions.filter((reaction) => reaction.liked).length,
      totalDislikes: reactions.filter((reaction) => !reaction.liked).length,
      changed: false,
    };
  }

  purgeUnverifiedOnlineWords(): number {
    let removed = 0;
    const removedIds: string[] = [];
    for (const [wordId, w] of [...this.words.entries()]) {
      if (w.source === 'curated' || w.source === 'custom') continue;
      const shape = isWellKnownCandidateShape(w.canonicalWord);
      const isTrendingSource =
        w.source === 'google_trends' || w.source === 'wikimedia_trending';
      if (
        isTrendingSource ||
        w.confidence < 0.96 ||
        !shape.ok ||
        isProfaneOrInvalid(w.canonicalWord)
      ) {
        this.words.delete(wordId);
        if (this.keyToWordId.get(w.canonicalKey) === wordId) {
          this.keyToWordId.delete(w.canonicalKey);
        }
        removedIds.push(wordId);
        removed++;
        if (isMongoReady()) {
          void WordModel.deleteOne({ wordId }).catch(() => undefined);
        }
      }
    }
    if (removed > 0) {
      this.invalidateWordCaches();
      if (this.sqliteStmts && removedIds.length > 0) {
        this.runInSqliteTransaction(() => {
          for (const id of removedIds) {
            this.sqliteStmts?.deleteWord.run(id);
          }
        });
      }
    }
    return removed;
  }

  private promoteLongWordsToHard(): number {
    const promoted: WordEntry[] = [];
    for (const word of this.words.values()) {
      if (countWordCharacters(word.canonicalWord) <= MAX_WORD_CHARACTERS || word.difficulty === 'hard') continue;
      word.difficulty = 'hard';
      promoted.push(word);
    }
    if (promoted.length === 0) return 0;

    this.invalidateWordCaches();
    if (this.sqliteStmts) {
      this.runInSqliteTransaction(() => {
        for (const word of promoted) this.bindWordUpsert(word);
      });
    }
    if (isMongoReady()) {
      for (const word of promoted) {
        void WordModel.updateOne({ wordId: word.wordId }, { $set: { difficulty: 'hard' } }).catch(() => undefined);
      }
    }
    return promoted.length;
  }

  isInitialized(): boolean {
    return this.initialized;
  }

  private invalidateWordCaches(): void {
    this.approvedCache = null;
    this.categoryPoolCache.clear();
  }

  private openSqlite(): void {
    const sqliteMod = loadNodeSqlite();
    if (!sqliteMod) {
      this.skipDiskPersist = true;
      return;
    }
    const { DatabaseSync: NodeDatabaseSync } = sqliteMod;
    const candidates = [
      this.sqlitePath,
      path.join(os.tmpdir(), 'aankibuki-data', path.basename(this.sqlitePath)),
    ];
    let db: DatabaseSync | null = null;
    for (const candidate of candidates) {
      try {
        fsSync.mkdirSync(path.dirname(candidate), { recursive: true });
        db = new NodeDatabaseSync(candidate);
        this.sqlitePath = candidate;
        break;
      } catch (err) {
        if (candidate === candidates[candidates.length - 1]) {
          console.warn(
            `[Aankibuki] SQLite disk unavailable (${err instanceof Error ? err.message : String(err)}); running in-memory`,
          );
          this.skipDiskPersist = true;
          this.sqliteDb = null;
          return;
        }
      }
    }
    if (!db) {
      this.skipDiskPersist = true;
      return;
    }
    db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = NORMAL;
      PRAGMA busy_timeout = 5000;
      PRAGMA temp_store = MEMORY;
      CREATE TABLE IF NOT EXISTS words (
        word_id TEXT PRIMARY KEY,
        canonical_word TEXT NOT NULL,
        canonical_key TEXT NOT NULL UNIQUE,
        alternatives_json TEXT NOT NULL,
        category TEXT NOT NULL,
        difficulty TEXT NOT NULL,
        region TEXT NOT NULL,
        source TEXT NOT NULL,
        approval_status TEXT NOT NULL,
        enabled INTEGER NOT NULL,
        confidence REAL NOT NULL,
        usage_count INTEGER NOT NULL,
        last_used_at TEXT,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_words_pool ON words(approval_status, enabled, category);
      CREATE TABLE IF NOT EXISTS admin_users (
        user_id TEXT PRIMARY KEY,
        username TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL,
        permissions_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS banned_terms (
        term TEXT PRIMARY KEY
      );
      CREATE TABLE IF NOT EXISTS discovery_logs (
        id TEXT PRIMARY KEY,
        started_at TEXT NOT NULL,
        finished_at TEXT NOT NULL,
        source_summary_json TEXT NOT NULL,
        discovered_count INTEGER NOT NULL,
        queued_pending_count INTEGER NOT NULL,
        skipped_duplicate_count INTEGER NOT NULL,
        status TEXT NOT NULL,
        error TEXT
      );
      CREATE TABLE IF NOT EXISTS kv_meta (
        k TEXT PRIMARY KEY,
        v_json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS drawing_likes (
        id TEXT NOT NULL UNIQUE,
        drawing_id TEXT NOT NULL,
        player_id TEXT NOT NULL,
        room_id TEXT NOT NULL,
        room_code TEXT NOT NULL,
        round INTEGER NOT NULL,
        turn_index INTEGER NOT NULL,
        drawer_player_id TEXT NOT NULL,
        nickname TEXT NOT NULL,
        created_at TEXT NOT NULL,
        liked INTEGER NOT NULL DEFAULT 1,
        PRIMARY KEY (drawing_id, player_id)
      );
      CREATE INDEX IF NOT EXISTS idx_drawing_likes_room ON drawing_likes(room_id, round, turn_index);
    `);
    const drawingLikeColumns = db.prepare('PRAGMA table_info(drawing_likes)').all() as Array<{ name?: string }>;
    if (!drawingLikeColumns.some((column) => column.name === 'liked')) {
      db.exec('ALTER TABLE drawing_likes ADD COLUMN liked INTEGER NOT NULL DEFAULT 1');
    }
    this.sqliteDb = db;
    this.sqliteStmts = {
      upsertWord: db.prepare(`
        INSERT INTO words (
          word_id, canonical_word, canonical_key, alternatives_json,
          category, difficulty, region, source, approval_status,
          enabled, confidence, usage_count, last_used_at, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(word_id) DO UPDATE SET
          canonical_word = excluded.canonical_word,
          canonical_key = excluded.canonical_key,
          alternatives_json = excluded.alternatives_json,
          category = excluded.category,
          difficulty = excluded.difficulty,
          region = excluded.region,
          source = excluded.source,
          approval_status = excluded.approval_status,
          enabled = excluded.enabled,
          confidence = excluded.confidence,
          usage_count = excluded.usage_count,
          last_used_at = excluded.last_used_at
      `),
      deleteWord: db.prepare('DELETE FROM words WHERE word_id = ?'),
      bumpWordUsage: db.prepare('UPDATE words SET usage_count = ?, last_used_at = ? WHERE word_id = ?'),
      upsertAdmin: db.prepare(`
        INSERT INTO admin_users (user_id, username, password_hash, role, permissions_json, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(user_id) DO UPDATE SET
          username = excluded.username,
          password_hash = excluded.password_hash,
          role = excluded.role,
          permissions_json = excluded.permissions_json
      `),
      insertBanned: db.prepare('INSERT OR IGNORE INTO banned_terms (term) VALUES (?)'),
      deleteBanned: db.prepare('DELETE FROM banned_terms WHERE term = ?'),
      insertDiscoveryLog: db.prepare(`
        INSERT OR REPLACE INTO discovery_logs (
          id, started_at, finished_at, source_summary_json,
          discovered_count, queued_pending_count, skipped_duplicate_count,
          status, error
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `),
      pruneDiscoveryLogs: db.prepare(`
        DELETE FROM discovery_logs WHERE id NOT IN (
          SELECT id FROM discovery_logs ORDER BY started_at DESC LIMIT ?
        )
      `),
      setKv: db.prepare(`
        INSERT INTO kv_meta (k, v_json) VALUES (?, ?)
        ON CONFLICT(k) DO UPDATE SET v_json = excluded.v_json
      `),
    };
  }

  private runInSqliteTransaction(fn: () => void): void {
    if (!this.sqliteDb) return;
    this.sqliteDb.exec('BEGIN IMMEDIATE');
    try {
      fn();
      this.sqliteDb.exec('COMMIT');
    } catch (err) {
      try {
        this.sqliteDb.exec('ROLLBACK');
      } catch {
        // ignore rollback error
      }
      throw err;
    }
  }

  private bindWordUpsert(entry: WordEntry): void {
    this.sqliteStmts?.upsertWord.run(
      entry.wordId,
      entry.canonicalWord,
      entry.canonicalKey,
      JSON.stringify(entry.alternatives),
      entry.category,
      entry.difficulty,
      entry.region,
      entry.source,
      entry.approvalStatus,
      entry.enabled ? 1 : 0,
      entry.confidence,
      entry.usageCount,
      entry.lastUsedAt,
      entry.createdAt,
    );
  }

  private syncMetaKv(key: string, value: unknown): void {
    if (!this.sqliteStmts) return;
    this.sqliteStmts.setKv.run(key, JSON.stringify(value));
  }

  private async loadFromDisk(): Promise<void> {
    this.openSqlite();
    if (!this.sqliteDb) return;

    const countRow = this.sqliteDb.prepare('SELECT COUNT(*) AS cnt FROM words').get();
    const hasRows = Number(countRow?.cnt ?? 0) > 0;
    if (!hasRows) {
      await this.migrateLegacyJsonIfPresent();
    }

    const wordRows = this.sqliteDb
      .prepare(
        `SELECT word_id, canonical_word, canonical_key, alternatives_json, category, difficulty,
                region, source, approval_status, enabled, confidence, usage_count, last_used_at, created_at
         FROM words`,
      )
      .all();

    for (const row of wordRows) {
      let alternatives: string[] = [];
      try {
        const parsed = JSON.parse(String(row.alternatives_json ?? '[]'));
        if (Array.isArray(parsed)) alternatives = parsed.map(String);
      } catch {
        alternatives = [];
      }
      const entry: WordEntry = {
        wordId: String(row.word_id),
        canonicalWord: String(row.canonical_word),
        canonicalKey: String(row.canonical_key),
        alternatives,
        category: row.category as WordCategory,
        difficulty: row.difficulty as Difficulty,
        region: row.region as Region,
        source: row.source as WordEntry['source'],
        approvalStatus: row.approval_status as ApprovalStatus,
        enabled: Number(row.enabled) === 1,
        confidence: Number(row.confidence ?? 1),
        usageCount: Number(row.usage_count ?? 0),
        lastUsedAt: row.last_used_at ? String(row.last_used_at) : null,
        createdAt: String(row.created_at),
      };
      this.words.set(entry.wordId, entry);
      this.keyToWordId.set(entry.canonicalKey, entry.wordId);
    }

    const adminRows = this.sqliteDb
      .prepare('SELECT user_id, username, password_hash, role, permissions_json, created_at FROM admin_users')
      .all();
    for (const row of adminRows) {
      let permissions = ['*'];
      try {
        const parsed = JSON.parse(String(row.permissions_json ?? '["*"]'));
        if (Array.isArray(parsed)) permissions = parsed.map(String);
      } catch {
        permissions = ['*'];
      }
      const rec: AdminUserRecord = {
        userId: String(row.user_id),
        username: String(row.username),
        passwordHash: String(row.password_hash),
        role: row.role as AdminUserRecord['role'],
        permissions,
        createdAt: String(row.created_at),
      };
      this.adminUsers.set(rec.username, rec);
    }

    const bannedRows = this.sqliteDb.prepare('SELECT term FROM banned_terms').all();
    for (const row of bannedRows) {
      const norm = normalizeText(String(row.term));
      if (norm) this.bannedTerms.add(norm);
    }

    const logRows = this.sqliteDb
      .prepare(
        `SELECT id, started_at, finished_at, source_summary_json, discovered_count,
                queued_pending_count, skipped_duplicate_count, status, error
         FROM discovery_logs ORDER BY started_at ASC LIMIT ?`,
      )
      .all(MAX_DISCOVERY_LOGS);
    for (const row of logRows) {
      let sourceSummary: Record<string, number> = {};
      try {
        sourceSummary = JSON.parse(String(row.source_summary_json ?? '{}')) as Record<string, number>;
      } catch {
        sourceSummary = {};
      }
      this.discoveryLogs.push({
        id: String(row.id),
        startedAt: String(row.started_at),
        finishedAt: String(row.finished_at),
        sourceSummary,
        discoveredCount: Number(row.discovered_count ?? 0),
        queuedPendingCount: Number(row.queued_pending_count ?? 0),
        skippedDuplicateCount: Number(row.skipped_duplicate_count ?? 0),
        status: row.status as DiscoveryRunLog['status'],
        ...(row.error ? { error: String(row.error) } : {}),
      });
    }

    const kvRows = this.sqliteDb.prepare('SELECT k, v_json FROM kv_meta').all();
    for (const row of kvRows) {
      const key = String(row.k);
      try {
        const val = JSON.parse(String(row.v_json ?? '{}'));
        if (key === 'engine_config' && val && typeof val === 'object') {
          this.engineConfig = { ...this.engineConfig, ...(val as Partial<WordEngineAdminConfig>) };
        } else if (key === 'discovery_cursors' && val && typeof val === 'object') {
          this.discoveryCursors = { ...(val as Record<string, string>) };
        }
      } catch {
        // ignore corrupt kv entry
      }
    }
  }

  private async migrateLegacyJsonIfPresent(): Promise<void> {
    if (!this.sqliteDb || !this.sqliteStmts) return;
    try {
      const raw = await fs.readFile(this.legacyJsonPath, 'utf8');
      const parsed = JSON.parse(raw) as LegacySnapshot;
      const seenKeys = new Set<string>();

      this.runInSqliteTransaction(() => {
        if (Array.isArray(parsed.words)) {
          for (const w of parsed.words) {
            if (!w?.wordId || !w?.canonicalKey || seenKeys.has(w.canonicalKey)) continue;
            seenKeys.add(w.canonicalKey);
            this.bindWordUpsert(w);
          }
        }
        if (Array.isArray(parsed.adminUsers)) {
          const seenAdmins = new Set<string>();
          for (const a of parsed.adminUsers) {
            if (!a?.userId || !a?.username || seenAdmins.has(a.username)) continue;
            seenAdmins.add(a.username);
            this.sqliteStmts?.upsertAdmin.run(
              a.userId,
              a.username,
              a.passwordHash,
              a.role,
              JSON.stringify(a.permissions ?? ['*']),
              a.createdAt,
            );
          }
        }
        if (Array.isArray(parsed.bannedTerms)) {
          for (const t of parsed.bannedTerms) {
            const norm = normalizeText(t);
            if (norm) this.sqliteStmts?.insertBanned.run(norm);
          }
        }
        if (Array.isArray(parsed.discoveryLogs)) {
          for (const l of parsed.discoveryLogs.slice(-MAX_DISCOVERY_LOGS)) {
            this.sqliteStmts?.insertDiscoveryLog.run(
              l.id,
              l.startedAt,
              l.finishedAt,
              JSON.stringify(l.sourceSummary ?? {}),
              l.discoveredCount,
              l.queuedPendingCount,
              l.skippedDuplicateCount,
              l.status,
              l.error ?? null,
            );
          }
        }
        if (parsed.engineConfig) {
          this.syncMetaKv('engine_config', { ...this.engineConfig, ...parsed.engineConfig });
        }
        if (parsed.discoveryCursors && typeof parsed.discoveryCursors === 'object') {
          this.syncMetaKv('discovery_cursors', parsed.discoveryCursors);
        }
      });
    } catch {
      // No legacy local-store.json present or unreadable; seed fresh database
    }
  }

  private async loadFromMongo(): Promise<void> {
    try {
      const [wordDocs, playerDocs, usageDocs, gameDocs, adminDocs, logDocs] = await Promise.all([
        WordModel.find({}).lean(),
        PlayerModel.find({}).lean(),
        WordUsageHistoryModel.find({}).sort({ usedAt: -1 }).limit(MAX_USAGE_HISTORY).lean(),
        GameHistoryModel.find({}).sort({ createdAt: -1 }).limit(MAX_GAME_HISTORY).lean(),
        AdminUserModel.find({}).lean(),
        DiscoveryLogModel.find({}).sort({ startedAt: -1 }).limit(MAX_DISCOVERY_LOGS).lean(),
      ]);

      for (const d of wordDocs) {
        const entry: WordEntry = {
          wordId: String(d.wordId),
          canonicalWord: String(d.canonicalWord),
          canonicalKey: String(d.canonicalKey),
          alternatives: Array.isArray(d.alternatives) ? d.alternatives.map(String) : [],
          category: d.category as WordCategory,
          difficulty: d.difficulty as Difficulty,
          region: d.region as Region,
          source: d.source as WordEntry['source'],
          approvalStatus: d.approvalStatus as ApprovalStatus,
          enabled: Boolean(d.enabled),
          confidence: Number(d.confidence ?? 1),
          usageCount: Number(d.usageCount ?? 0),
          lastUsedAt: d.lastUsedAt ? new Date(d.lastUsedAt as Date | string).toISOString() : null,
          createdAt: d.createdAt ? new Date(d.createdAt as Date | string).toISOString() : new Date().toISOString(),
        };
        this.words.set(entry.wordId, entry);
        this.keyToWordId.set(entry.canonicalKey, entry.wordId);
      }

      for (const p of playerDocs) {
        const stats = (p.statistics ?? {}) as Partial<PlayerRecord['statistics']>;
        const rec: PlayerRecord = {
          playerId: String(p.playerId),
          nickname: String(p.nickname),
          avatar: p.avatar as PlayerRecord['avatar'],
          isGuest: Boolean(p.isGuest ?? true),
          online: false,
          statistics: {
            gamesPlayed: Number(stats.gamesPlayed ?? 0),
            gamesWon: Number(stats.gamesWon ?? 0),
            totalPoints: Number(stats.totalPoints ?? 0),
            correctGuesses: Number(stats.correctGuesses ?? 0),
            drawingsCompleted: Number(stats.drawingsCompleted ?? 0),
            recentWordIds: Array.isArray(stats.recentWordIds) ? stats.recentWordIds.map(String) : [],
          },
          createdAt: new Date(p.createdAt as Date | string).toISOString(),
          updatedAt: new Date(p.updatedAt as Date | string).toISOString(),
        };
        this.players.set(rec.playerId, rec);
      }

      this.wordUsageHistory = usageDocs
        .map((u) => ({
          id: String(u.id),
          wordId: String(u.wordId),
          canonicalKey: String(u.canonicalKey),
          roomId: String(u.roomId),
          playerIds: Array.isArray(u.playerIds) ? u.playerIds.map(String) : [],
          usedAt: new Date(u.usedAt as Date | string).toISOString(),
        }))
        .reverse();

      this.gameHistory = gameDocs
        .map((g) => ({
          id: String(g.id),
          roomId: String(g.roomId),
          roomCode: String(g.roomCode),
          players: (g.players ?? []) as GameHistoryRecord['players'],
          rounds: Number(g.rounds),
          winnerId: g.winnerId ? String(g.winnerId) : null,
          winnerNickname: g.winnerNickname ? String(g.winnerNickname) : null,
          createdAt: new Date(g.createdAt as Date | string).toISOString(),
        }))
        .reverse();

      for (const a of adminDocs) {
        const rec: AdminUserRecord = {
          userId: String(a.userId),
          username: String(a.username),
          passwordHash: String(a.passwordHash),
          role: a.role as AdminUserRecord['role'],
          permissions: Array.isArray(a.permissions) ? a.permissions.map(String) : ['*'],
          createdAt: new Date(a.createdAt as Date | string).toISOString(),
        };
        this.adminUsers.set(rec.username, rec);
      }

      this.discoveryLogs = logDocs
        .map((l) => ({
          id: String(l.id),
          startedAt: String(l.startedAt),
          finishedAt: String(l.finishedAt),
          sourceSummary: (l.sourceSummary ?? {}) as Record<string, number>,
          discoveredCount: Number(l.discoveredCount ?? 0),
          queuedPendingCount: Number(l.queuedPendingCount ?? 0),
          skippedDuplicateCount: Number(l.skippedDuplicateCount ?? 0),
          status: l.status as DiscoveryRunLog['status'],
          ...(l.error ? { error: String(l.error) } : {}),
        }))
        .reverse();
    } catch (err) {
      this.addErrorLog('mongo-load', err instanceof Error ? err.message : String(err));
    }
  }

  private async ensureSeededWords(): Promise<void> {
    const { words: curated } = buildCuratedWordDatabase();
    const curatedKeys = new Set(curated.map((w) => w.canonicalKey));
    const newlyInserted: WordEntry[] = [];
    const removedIds: string[] = [];

    // Remove curated words that were retired from seed catalogs
    for (const [wordId, existing] of [...this.words.entries()]) {
      if (existing.source === 'curated' && !curatedKeys.has(existing.canonicalKey)) {
        this.words.delete(wordId);
        if (this.keyToWordId.get(existing.canonicalKey) === wordId) {
          this.keyToWordId.delete(existing.canonicalKey);
        }
        removedIds.push(wordId);
        if (isMongoReady()) {
          void WordModel.deleteOne({ wordId }).catch(() => undefined);
        }
      }
    }

    for (const w of curated) {
      if (!this.keyToWordId.has(w.canonicalKey)) {
        this.words.set(w.wordId, w);
        this.keyToWordId.set(w.canonicalKey, w.wordId);
        newlyInserted.push(w);
      }
    }

    if (newlyInserted.length > 0 || removedIds.length > 0) {
      this.invalidateWordCaches();
      if (this.sqliteStmts) {
        this.runInSqliteTransaction(() => {
          for (const id of removedIds) {
            this.sqliteStmts?.deleteWord.run(id);
          }
          for (const w of newlyInserted) {
            this.bindWordUpsert(w);
          }
        });
      }
      if (isMongoReady() && newlyInserted.length > 0) {
        try {
          await WordModel.insertMany(newlyInserted, { ordered: false });
        } catch {
          // ignore duplicate key race on boot
        }
      }
    }
  }

  private async ensureDefaultAdmin(): Promise<void> {
    if (!this.adminUsers.has(env.adminUsername)) {
      const passwordHash = await bcrypt.hash(env.adminPassword, 10);
      const admin: AdminUserRecord = {
        userId: uuidv4(),
        username: env.adminUsername,
        passwordHash,
        role: 'superadmin',
        permissions: ['*'],
        createdAt: new Date().toISOString(),
      };
      this.adminUsers.set(admin.username, admin);
      this.sqliteStmts?.upsertAdmin.run(
        admin.userId,
        admin.username,
        admin.passwordHash,
        admin.role,
        JSON.stringify(admin.permissions),
        admin.createdAt,
      );
      if (isMongoReady()) {
        try {
          await AdminUserModel.updateOne(
            { username: admin.username },
            { $setOnInsert: admin },
            { upsert: true },
          );
        } catch {
          // ignore
        }
      }
    }
  }

  schedulePersist(): void {
    // Incremental SQLite WAL writes happen synchronously per-row; no monolithic JSON rewrite needed.
  }

  async persistNow(): Promise<void> {
    if (this.skipDiskPersist || isMongoReady() || !this.sqliteDb) return;
    this.syncMetaKv('engine_config', this.engineConfig);
    this.syncMetaKv('discovery_cursors', this.discoveryCursors);
    try {
      this.sqliteDb.exec('PRAGMA wal_checkpoint(PASSIVE)');
    } catch {
      // ignore checkpoint contention
    }
  }

  getExistingCanonicalKeys(): Set<string> {
    return new Set(this.keyToWordId.keys());
  }

  getApprovedEnabledWords(): WordEntry[] {
    if (!this.approvedCache) {
      const list: WordEntry[] = [];
      for (const w of this.words.values()) {
        if (w.approvalStatus === 'approved' && w.enabled && !this.isTermBanned(w.canonicalWord)) {
          list.push(w);
        }
      }
      this.approvedCache = list;
    }
    return this.approvedCache;
  }

  getCategoryWordsCached(category: WordCategory): WordEntry[] {
    let cached = this.categoryPoolCache.get(category);
    if (!cached) {
      cached = this.getApprovedEnabledWords().filter((w) => w.category === category);
      this.categoryPoolCache.set(category, cached);
    }
    return cached;
  }

  getAllWords(filter?: WordQueryFilter): { words: WordEntry[]; total: number } {
    const searchNorm = filter?.search ? normalizeText(filter.search) : '';
    const filtered: WordEntry[] = [];

    for (const w of this.words.values()) {
      if (filter?.category && filter.category !== 'all' && w.category !== filter.category) continue;
      if (filter?.difficulty && filter.difficulty !== 'all' && w.difficulty !== filter.difficulty) continue;
      if (filter?.region && filter.region !== 'all' && w.region !== filter.region) continue;
      if (filter?.approvalStatus && filter.approvalStatus !== 'all' && w.approvalStatus !== filter.approvalStatus) {
        continue;
      }
      if (filter?.enabled !== undefined && filter.enabled !== 'all' && w.enabled !== filter.enabled) {
        continue;
      }
      if (searchNorm) {
        const matchCanonical = normalizeText(w.canonicalWord).includes(searchNorm);
        const matchAlt = w.alternatives.some((a) => normalizeText(a).includes(searchNorm));
        if (!matchCanonical && !matchAlt) continue;
      }
      filtered.push(w);
    }

    // Pending items newest-first when filtering pending, else newest/usage balanced
    filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const total = filtered.length;
    const offset = Math.max(0, filter?.offset ?? 0);
    const limit = Math.max(1, Math.min(filter?.limit ?? 100, 500));
    return {
      words: filtered.slice(offset, offset + limit),
      total,
    };
  }

  getWordById(wordId: string): WordEntry | undefined {
    return this.words.get(wordId);
  }

  getCategoryCounts(): Record<string, number> {
    const counts: Record<string, number> = {};
    for (const w of this.getApprovedEnabledWords()) {
      counts[w.category] = (counts[w.category] ?? 0) + 1;
    }
    return counts;
  }

  getWordStatsSummary(): {
    total: number;
    approved: number;
    pending: number;
    rejected: number;
    enabled: number;
    neverUsed: number;
    totalUsages: number;
    duplicateKeys: number;
  } {
    let approved = 0;
    let pending = 0;
    let rejected = 0;
    let enabled = 0;
    let neverUsed = 0;
    let totalUsages = 0;

    for (const w of this.words.values()) {
      if (w.approvalStatus === 'approved') approved++;
      else if (w.approvalStatus === 'pending') pending++;
      else rejected++;
      if (w.enabled) enabled++;
      if (w.usageCount === 0 && w.approvalStatus === 'approved') neverUsed++;
      totalUsages += w.usageCount;
    }

    return {
      total: this.words.size,
      approved,
      pending,
      rejected,
      enabled,
      neverUsed,
      totalUsages,
      duplicateKeys: Math.max(0, this.words.size - this.keyToWordId.size),
    };
  }

  addWordCandidate(input: CandidateWordInput): { valid: boolean; reason?: string; entry?: WordEntry } {
    const existingKeys = new Set(this.keyToWordId.keys());
    const result = validateAndBuildWord(input, existingKeys);
    if (!result.valid || !result.entry) {
      return result;
    }

    if (this.isTermBanned(result.entry.canonicalWord)) {
      return { valid: false, reason: 'banned' };
    }

    // Respect optional per-category cap only when maxWordsPerCategory > 0 (0 = unlimited!)
    if (
      result.entry.source !== 'curated' &&
      this.engineConfig.maxWordsPerCategory > 0 &&
      result.entry.approvalStatus === 'approved'
    ) {
      const catCount = this.getCategoryWordsCached(result.entry.category).length;
      if (catCount >= this.engineConfig.maxWordsPerCategory) {
        return { valid: false, reason: 'category_limit_reached' };
      }
    }

    this.words.set(result.entry.wordId, result.entry);
    this.keyToWordId.set(result.entry.canonicalKey, result.entry.wordId);
    this.invalidateWordCaches();
    this.bindWordUpsert(result.entry);

    if (isMongoReady()) {
      void WordModel.create(result.entry).catch((e) =>
        this.addErrorLog('word-create', e instanceof Error ? e.message : String(e)),
      );
    }

    return result;
  }

  updateWord(
    wordId: string,
    patch: Partial<Pick<WordEntry, 'canonicalWord' | 'alternatives' | 'category' | 'difficulty' | 'region' | 'approvalStatus' | 'enabled'>>,
  ): WordEntry | null {
    const existing = this.words.get(wordId);
    if (!existing) return null;

    if (patch.canonicalWord !== undefined && patch.canonicalWord.trim()) {
      const newWord = patch.canonicalWord.trim();
      const newKey = canonicalKey(newWord);
      const owner = this.keyToWordId.get(newKey);
      if (owner && owner !== wordId) {
        return null; // Would collide with another word
      }
      this.keyToWordId.delete(existing.canonicalKey);
      existing.canonicalWord = newWord;
      existing.canonicalKey = newKey;
      this.keyToWordId.set(newKey, wordId);
    }
    if (patch.alternatives !== undefined) {
      existing.alternatives = [...new Set(patch.alternatives.map((a) => a.trim()).filter(Boolean))];
    }
    if (patch.category !== undefined) existing.category = patch.category;
    if (patch.difficulty !== undefined) existing.difficulty = patch.difficulty;
    if (patch.region !== undefined) existing.region = patch.region;
    if (patch.approvalStatus !== undefined) existing.approvalStatus = patch.approvalStatus;
    if (patch.enabled !== undefined) existing.enabled = patch.enabled;
    if (countWordCharacters(existing.canonicalWord) > MAX_WORD_CHARACTERS) existing.difficulty = 'hard';

    this.invalidateWordCaches();
    this.bindWordUpsert(existing);

    if (isMongoReady()) {
      void WordModel.updateOne({ wordId }, { $set: existing }).catch((e) =>
        this.addErrorLog('word-update', e instanceof Error ? e.message : String(e)),
      );
    }

    return existing;
  }

  deleteWord(wordId: string): boolean {
    const existing = this.words.get(wordId);
    if (!existing) return false;
    this.words.delete(wordId);
    if (this.keyToWordId.get(existing.canonicalKey) === wordId) {
      this.keyToWordId.delete(existing.canonicalKey);
    }
    this.invalidateWordCaches();
    this.sqliteStmts?.deleteWord.run(wordId);

    if (isMongoReady()) {
      void WordModel.deleteOne({ wordId }).catch((e) =>
        this.addErrorLog('word-delete', e instanceof Error ? e.message : String(e)),
      );
    }
    return true;
  }

  deduplicateWords(): { removedCount: number } {
    const byKey = new Map<string, WordEntry>();
    const removedIds: string[] = [];
    const updatedKeepers = new Set<WordEntry>();
    let removedCount = 0;

    for (const [wordId, entry] of [...this.words.entries()]) {
      const key = canonicalKey(entry.canonicalWord);
      const keeper = byKey.get(key);
      if (!keeper) {
        entry.canonicalKey = key;
        byKey.set(key, entry);
      } else {
        // Merge alternatives & highest usage count into keeper
        const altSet = new Set([
          ...keeper.alternatives,
          entry.canonicalWord,
          ...entry.alternatives,
        ]);
        altSet.delete(keeper.canonicalWord);
        keeper.alternatives = [...altSet];
        keeper.usageCount += entry.usageCount;
        updatedKeepers.add(keeper);
        this.words.delete(wordId);
        removedIds.push(wordId);
        removedCount++;
        if (isMongoReady()) {
          void WordModel.deleteOne({ wordId }).catch(() => undefined);
        }
      }
    }

    this.keyToWordId.clear();
    for (const entry of byKey.values()) {
      this.keyToWordId.set(entry.canonicalKey, entry.wordId);
    }

    if (removedCount > 0) {
      this.invalidateWordCaches();
      if (this.sqliteStmts) {
        this.runInSqliteTransaction(() => {
          for (const id of removedIds) {
            this.sqliteStmts?.deleteWord.run(id);
          }
          for (const keeper of updatedKeepers) {
            this.bindWordUpsert(keeper);
          }
        });
      }
    }
    return { removedCount };
  }

  recordWordUsageAtomic(wordId: string, roomId: string, playerIds: string[]): void {
    const nowIso = new Date().toISOString();
    const word = this.words.get(wordId);
    const key = word ? word.canonicalKey : wordId;

    if (word) {
      word.usageCount += 1;
      word.lastUsedAt = nowIso;
      this.sqliteStmts?.bumpWordUsage.run(word.usageCount, word.lastUsedAt, wordId);
    }

    const usageRec: WordUsageHistoryRecord = {
      id: uuidv4(),
      wordId,
      canonicalKey: key,
      roomId,
      playerIds: [...playerIds],
      usedAt: nowIso,
    };
    this.wordUsageHistory.push(usageRec);
    if (this.wordUsageHistory.length > MAX_USAGE_HISTORY) {
      this.wordUsageHistory.splice(0, this.wordUsageHistory.length - MAX_USAGE_HISTORY);
    }

    for (const pid of playerIds) {
      const player = this.players.get(pid);
      if (player) {
        const filtered = player.statistics.recentWordIds.filter((id) => id !== wordId);
        filtered.push(wordId);
        if (filtered.length > MAX_PLAYER_RECENT_WORDS) {
          filtered.splice(0, filtered.length - MAX_PLAYER_RECENT_WORDS);
        }
        player.statistics.recentWordIds = filtered;
        player.updatedAt = nowIso;
      }
    }

    if (isMongoReady()) {
      if (word) {
        void WordModel.updateOne(
          { wordId },
          { $inc: { usageCount: 1 }, $set: { lastUsedAt: new Date(nowIso) } },
        ).catch(() => undefined);
      }
      void WordUsageHistoryModel.create(usageRec).catch(() => undefined);
    }
  }

  getRecentlyUsedWords(limit = 50): Array<{ word: WordEntry | null; record: WordUsageHistoryRecord }> {
    return this.wordUsageHistory
      .slice(-Math.max(1, limit))
      .reverse()
      .map((record) => ({
        word: this.words.get(record.wordId) ?? null,
        record,
      }));
  }

  getRecentWordIdsForPlayers(playerIds: string[], lookbackHours: number): Set<string> {
    const out = new Set<string>();
    const cutoffMs = Date.now() - Math.max(1, lookbackHours) * 3600_000;
    const playerSet = new Set(playerIds);

    for (const pid of playerIds) {
      const p = this.players.get(pid);
      if (p) {
        for (const wid of p.statistics.recentWordIds) {
          out.add(wid);
        }
      }
    }

    for (let i = this.wordUsageHistory.length - 1; i >= 0; i--) {
      const rec = this.wordUsageHistory[i];
      if (!rec) continue;
      if (Date.parse(rec.usedAt) < cutoffMs) break;
      if (rec.playerIds.some((pid) => playerSet.has(pid))) {
        out.add(rec.wordId);
      }
    }

    return out;
  }

  getRecentGlobalWordIds(limit = 300): Set<string> {
    return new Set(this.wordUsageHistory.slice(-Math.max(1, limit)).map((record) => record.wordId));
  }

  upsertPlayer(player: PlayerRecord): PlayerRecord {
    const existing = this.players.get(player.playerId);
    const merged: PlayerRecord = existing
      ? {
          ...existing,
          nickname: player.nickname,
          avatar: player.avatar,
          online: player.online,
          updatedAt: new Date().toISOString(),
        }
      : player;
    this.players.set(merged.playerId, merged);

    if (isMongoReady()) {
      void PlayerModel.updateOne(
        { playerId: merged.playerId },
        { $set: merged },
        { upsert: true },
      ).catch(() => undefined);
    }
    return merged;
  }

  getPlayer(playerId: string): PlayerRecord | undefined {
    return this.players.get(playerId);
  }

  prunePlayer(playerId: string): boolean {
    return this.players.delete(playerId);
  }

  incrementPlayerStats(
    playerId: string,
    delta: { gamesPlayed?: number; gamesWon?: number; totalPoints?: number; correctGuesses?: number; drawingsCompleted?: number },
  ): void {
    const p = this.players.get(playerId);
    if (!p) return;
    p.statistics.gamesPlayed += delta.gamesPlayed ?? 0;
    p.statistics.gamesWon += delta.gamesWon ?? 0;
    p.statistics.totalPoints += delta.totalPoints ?? 0;
    p.statistics.correctGuesses += delta.correctGuesses ?? 0;
    p.statistics.drawingsCompleted += delta.drawingsCompleted ?? 0;
    p.updatedAt = new Date().toISOString();

    if (isMongoReady()) {
      void PlayerModel.updateOne({ playerId }, { $set: { statistics: p.statistics } }).catch(() => undefined);
    }
  }

  listPlayers(): PlayerRecord[] {
    return [...this.players.values()];
  }

  getTotalPlayerCount(): number {
    return this.players.size;
  }

  saveGameHistory(record: GameHistoryRecord): void {
    this.gameHistory.push(record);
    if (this.gameHistory.length > MAX_GAME_HISTORY) {
      this.gameHistory.splice(0, this.gameHistory.length - MAX_GAME_HISTORY);
    }
    if (isMongoReady()) {
      void GameHistoryModel.create(record).catch(() => undefined);
    }
  }

  getGameHistory(limit = 30): GameHistoryRecord[] {
    return this.gameHistory.slice(-limit).reverse();
  }

  getAdminByUsername(username: string): AdminUserRecord | undefined {
    return this.adminUsers.get(username);
  }

  getEngineConfig(): WordEngineAdminConfig {
    return { ...this.engineConfig };
  }

  updateEngineConfig(patch: Partial<WordEngineAdminConfig>): WordEngineAdminConfig {
    this.engineConfig = { ...this.engineConfig, ...patch };
    this.syncMetaKv('engine_config', this.engineConfig);
    return this.getEngineConfig();
  }

  getBannedTerms(): string[] {
    return [...this.bannedTerms].sort();
  }

  addBannedTerm(term: string): string[] {
    const norm = normalizeText(term);
    if (norm) {
      this.bannedTerms.add(norm);
      this.invalidateWordCaches();
      this.sqliteStmts?.insertBanned.run(norm);
    }
    return this.getBannedTerms();
  }

  removeBannedTerm(term: string): string[] {
    const norm = normalizeText(term);
    this.bannedTerms.delete(norm);
    this.invalidateWordCaches();
    if (norm) {
      this.sqliteStmts?.deleteBanned.run(norm);
    }
    return this.getBannedTerms();
  }

  isTermBanned(word: string): boolean {
    if (this.bannedTerms.size === 0) return false;
    const norm = normalizeText(word);
    if (this.bannedTerms.has(norm)) return true;
    const tokens = norm.split(' ');
    return tokens.some((t) => this.bannedTerms.has(t));
  }

  addDiscoveryLog(log: DiscoveryRunLog): void {
    this.discoveryLogs.push(log);
    if (this.discoveryLogs.length > MAX_DISCOVERY_LOGS) {
      this.discoveryLogs.splice(0, this.discoveryLogs.length - MAX_DISCOVERY_LOGS);
    }
    if (this.sqliteStmts) {
      this.sqliteStmts.insertDiscoveryLog.run(
        log.id,
        log.startedAt,
        log.finishedAt,
        JSON.stringify(log.sourceSummary ?? {}),
        log.discoveredCount,
        log.queuedPendingCount,
        log.skippedDuplicateCount,
        log.status,
        log.error ?? null,
      );
      this.sqliteStmts.pruneDiscoveryLogs.run(MAX_DISCOVERY_LOGS);
    }
    if (isMongoReady()) {
      void DiscoveryLogModel.create(log).catch(() => undefined);
    }
  }

  getDiscoveryLogs(limit = 25): DiscoveryRunLog[] {
    return this.discoveryLogs.slice(-limit).reverse();
  }

  getDiscoveryCursor(key: string): string | undefined {
    return this.discoveryCursors[key];
  }

  setDiscoveryCursor(key: string, cursor: string | undefined): void {
    if (!cursor) {
      delete this.discoveryCursors[key];
    } else {
      this.discoveryCursors[key] = cursor;
    }
    this.syncMetaKv('discovery_cursors', this.discoveryCursors);
  }

  getRecentDiscoveredWords(limit = 16): WordEntry[] {
    const out: WordEntry[] = [];
    for (const w of this.words.values()) {
      if (w.approvalStatus === 'approved' && w.enabled && w.source !== 'curated') {
        out.push(w);
      }
    }
    return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
  }

  addErrorLog(scope: string, message: string): void {
    this.errorLogs.push({
      id: uuidv4(),
      timestamp: new Date().toISOString(),
      scope,
      message,
    });
    if (this.errorLogs.length > MAX_ERROR_LOGS) {
      this.errorLogs.splice(0, this.errorLogs.length - MAX_ERROR_LOGS);
    }
  }

  getErrorLogs(limit = 50): ErrorLogEntry[] {
    return this.errorLogs.slice(-limit).reverse();
  }
}

export const dataStore = new DataStore();
