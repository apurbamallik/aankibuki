import { Server } from 'socket.io';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { isMongoReady } from '../config/db.js';
import { RoomModel } from '../models/schemas.js';
import { DataStore, dataStore as defaultStore } from '../repositories/dataStore.js';
import {
  ChatMessage,
  GameMode,
  PlayerAvatar,
  PublicRoomSnapshot,
  Region,
  RoomPlayer,
  RoomSettings,
  RoomStatus,
  StrokeCommand,
  WORD_CATEGORIES,
  WordCategory,
  WordEntry,
} from '../types.js';
import {
  canonicalKey,
  countWordCharacters,
  isGuessClose,
  isGuessExactMatch,
  isProfaneOrInvalid,
  maskSecretWord,
  MAX_WORD_CHARACTERS,
  normalizeText,
} from '../utils/wordNormalize.js';
import { WordSelector } from '../word-engine/wordSelector.js';

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const DEFAULT_AVATAR: PlayerAvatar = {
  presetId: 'baul',
  bgColor: '#F59E0B',
  accentColor: '#D93829',
  accessory: 'none',
};

export const RoomSettingsSchema = z.object({
  rounds: z.number().int().min(2).max(10).default(3),
  drawTime: z.number().int().min(90).max(240).default(90),
  difficulty: z.enum(['easy', 'medium', 'hard', 'mixed']).default('mixed'),
  wordChoices: z.number().int().min(1).max(5).default(3),
  hintCount: z.number().int().min(0).max(5).default(2),
  gameMode: z.enum(['normal', 'hidden', 'combination']).default('normal'),
  maxPlayers: z.number().int().min(2).max(20).default(12),
  categories: z
    .array(z.enum(WORD_CATEGORIES))
    .default([...WORD_CATEGORIES]),
  customWords: z.array(z.string().trim().max(42)).max(1000).default([]),
  useCustomWordsOnly: z.boolean().default(false),
  region: z.enum(['West Bengal', 'Bangladesh', 'Both']).default('Both'),
  allowCategoryFallback: z.boolean().default(true),
});

function buildHintRevealSchedule(
  drawTime: number,
  hintCount: number,
  gameMode: GameMode,
): number[] {
  if (hintCount <= 0 || gameMode === 'hidden' || drawTime <= 2) return [];
  const highest = Math.max(1, Math.min(drawTime - 1, Math.floor(drawTime * 0.72)));
  const lowest = Math.max(1, Math.floor(drawTime * 0.12));
  const used = new Set<number>();
  for (let i = 0; i < hintCount; i++) {
    const ratio = hintCount === 1 ? 0.5 : i / (hintCount - 1);
    let t = Math.round(highest - ratio * Math.max(0, highest - lowest));
    while (used.has(t) && t > 1) t--;
    while (used.has(t) && t < drawTime - 1) t++;
    if (t >= 1 && t < drawTime) used.add(t);
  }
  return [...used].sort((a, b) => b - a);
}

export interface RoomRuntime {
  roomId: string;
  roomCode: string;
  isPublic: boolean;
  hostId: string;
  status: RoomStatus;
  settings: RoomSettings;
  players: RoomPlayer[];
  currentRound: number;
  totalRounds: number;
  turnIndex: number;
  turnOrder: string[];
  currentDrawerId: string | null;
  timeLeft: number;
  drawingStartedAt: number;
  canvasHistory: StrokeCommand[];
  drawingId: string | null;
  drawingLikeCount: number;
  drawingDislikeCount: number;
  lastRevealedWord: string | null;
  createdAt: string;

  // Server-authoritative private state (NEVER sent to guessers)
  secretWord: WordEntry | null;
  pendingChoices: WordEntry[];
  pendingComboSources: Map<string, WordEntry[]>;
  revealedIndices: Set<number>;
  hintRevealTimes: number[];
  mixedLongWordChanceUsed: boolean;
  usedWordIds: Set<string>;
  usedCanonicalKeys: Set<string>;
  recentRoomWords: Array<{ wordId: string; canonicalKey: string }>;
  offeredWordIds: Set<string>;
  correctGuessOrder: string[];
  phaseTimer: NodeJS.Timeout | null;
  transitionTimer: NodeJS.Timeout | null;
  emptyRoomTimer: NodeJS.Timeout | null;
  disconnectTimers: Map<string, NodeJS.Timeout>;
  chatRateMap: Map<string, { lastText: string; lastAt: number; burstCount: number; windowStart: number }>;
}

export interface GameManagerOptions {
  store?: DataStore;
  wordSelector?: WordSelector;
  pickTimeoutMs?: number;
  roundEndDelayMs?: number;
  disconnectGraceMs?: number;
  tickIntervalMs?: number;
  finishedRoomTtlMs?: number;
}

const CORRECT_GUESS_SPEED_POINTS = 200;
const FIRST_CORRECT_GUESS_BONUS = 25;
const DRAWER_POINTS_PER_CORRECT_GUESS = 15;

export function createDefaultSettings(partial?: Partial<RoomSettings>): RoomSettings {
  return RoomSettingsSchema.parse(partial ?? {});
}

function sanitizeNickname(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 22);
  if (!cleaned || isProfaneOrInvalid(cleaned)) {
    return `Addabaj${Math.floor(100 + Math.random() * 899)}`;
  }
  return cleaned;
}

function sanitizeAvatar(raw?: Partial<PlayerAvatar>): PlayerAvatar {
  return {
    presetId: raw?.presetId?.slice(0, 24) || DEFAULT_AVATAR.presetId,
    bgColor: raw?.bgColor?.slice(0, 16) || DEFAULT_AVATAR.bgColor,
    accentColor: raw?.accentColor?.slice(0, 16) || DEFAULT_AVATAR.accentColor,
    accessory: raw?.accessory?.slice(0, 24) || DEFAULT_AVATAR.accessory,
  };
}

export class GameManager {
  private readonly store: DataStore;
  private readonly selector: WordSelector;
  private readonly pickTimeoutMs: number;
  private readonly roundEndDelayMs: number;
  private readonly disconnectGraceMs: number;
  private readonly tickIntervalMs: number;
  private readonly finishedRoomTtlMs: number;

  private io: Server | null = null;
  private rooms = new Map<string, RoomRuntime>();
  private codeToRoomId = new Map<string, string>();
  private socketMember = new Map<string, { roomId: string; playerId: string }>();
  private onlineSockets = new Set<string>();

  constructor(options: GameManagerOptions = {}) {
    this.store = options.store ?? defaultStore;
    this.selector = options.wordSelector ?? new WordSelector(this.store);
    this.pickTimeoutMs = options.pickTimeoutMs ?? 15_000;
    this.roundEndDelayMs = options.roundEndDelayMs ?? 4_200;
    this.disconnectGraceMs = options.disconnectGraceMs ?? 90_000;
    this.tickIntervalMs = options.tickIntervalMs ?? 1_000;
    this.finishedRoomTtlMs = options.finishedRoomTtlMs ?? 120_000;
  }

  private isPlayerActiveInAnyRoom(playerId: string, excludeRoomId?: string): boolean {
    for (const [rid, r] of this.rooms.entries()) {
      if (excludeRoomId && rid === excludeRoomId) continue;
      if (r.players.some((p) => p.playerId === playerId)) return true;
    }
    return false;
  }

  private pruneDepartedPlayerIfUnused(playerId: string, currentRoomId?: string): void {
    if (!this.isPlayerActiveInAnyRoom(playerId, currentRoomId)) {
      this.store.prunePlayer(playerId);
    }
  }

  private syncEmptyRoomCleanup(room: RoomRuntime): void {
    const hasConnectedPlayer = room.players.some((player) => player.connected);
    if (hasConnectedPlayer) {
      if (room.emptyRoomTimer) clearTimeout(room.emptyRoomTimer);
      room.emptyRoomTimer = null;
      return;
    }
    if (room.emptyRoomTimer || !this.rooms.has(room.roomId)) return;

    room.emptyRoomTimer = setTimeout(() => {
      room.emptyRoomTimer = null;
      if (this.rooms.has(room.roomId) && !room.players.some((player) => player.connected)) {
        this.destroyRoom(room.roomId);
      }
    }, 60_000);
    room.emptyRoomTimer.unref();
  }

  attachIo(io: Server): void {
    this.io = io;
  }

  registerConnection(socketId: string): void {
    this.onlineSockets.add(socketId);
  }

  getOnlineCount(): number {
    return this.onlineSockets.size;
  }

  listPublicRooms(): Array<{
    roomId: string;
    roomCode: string;
    playerCount: number;
    maxPlayers: number;
    status: RoomStatus;
    region: Region;
    categories: WordCategory[];
  }> {
    const out: Array<{
      roomId: string;
      roomCode: string;
      playerCount: number;
      maxPlayers: number;
      status: RoomStatus;
      region: Region;
      categories: WordCategory[];
    }> = [];

    for (const room of this.rooms.values()) {
      if (!room.isPublic) continue;
      out.push({
        roomId: room.roomId,
        roomCode: room.roomCode,
        playerCount: room.players.filter((p) => !p.isSpectator).length,
        maxPlayers: room.settings.maxPlayers,
        status: room.status,
        region: room.settings.region,
        categories: room.settings.categories,
      });
    }
    return out;
  }

  listAllRoomsAdmin(): Array<{
    roomId: string;
    roomCode: string;
    isPublic: boolean;
    status: RoomStatus;
    playerCount: number;
    currentRound: number;
    totalRounds: number;
    usedWordCount: number;
    createdAt: string;
  }> {
    return [...this.rooms.values()].map((r) => ({
      roomId: r.roomId,
      roomCode: r.roomCode,
      isPublic: r.isPublic,
      status: r.status,
      playerCount: r.players.length,
      currentRound: r.currentRound,
      totalRounds: r.totalRounds,
      usedWordCount: r.usedWordIds.size,
      createdAt: r.createdAt,
    }));
  }

  getRoomByCode(roomCode: string): PublicRoomSnapshot | null {
    const rid = this.codeToRoomId.get(roomCode.trim().toUpperCase());
    if (!rid) return null;
    const room = this.rooms.get(rid);
    return room ? this.toPublicSnapshot(room) : null;
  }

  /**
   * Expose ONLY sanitized public snapshot (never includes secretWord or pendingChoices!).
   */
  toPublicSnapshot(room: RoomRuntime): PublicRoomSnapshot {
    let wordHint = '';
    let wordLengthGroups: number[] = [];
    if (room.secretWord && (room.status === 'drawing' || room.status === 'picking')) {
      if (room.settings.gameMode === 'hidden') {
        wordHint = '?';
        wordLengthGroups = [];
      } else {
        const masked = maskSecretWord(room.secretWord.canonicalWord, room.revealedIndices);
        wordHint = masked.hint;
        wordLengthGroups = masked.wordLengthGroups;
      }
    }

    return {
      roomId: room.roomId,
      roomCode: room.roomCode,
      isPublic: room.isPublic,
      hostId: room.hostId,
      status: room.status,
      settings:
        room.status === 'picking' || room.status === 'drawing'
          ? { ...room.settings, customWords: [] }
          : room.settings,
      players: room.players.map((p) => ({ ...p })),
      currentRound: room.currentRound,
      totalRounds: room.totalRounds,
      turnIndex: room.turnIndex,
      currentDrawerId: room.currentDrawerId,
      wordHint,
      wordLengthGroups,
      timeLeft: room.timeLeft,
      usedWordCount: room.usedWordIds.size,
      canvasHistory: [...room.canvasHistory],
      drawingId: room.drawingId,
      drawingLikeCount: room.drawingLikeCount,
      drawingDislikeCount: room.drawingDislikeCount,
      lastRevealedWord: room.lastRevealedWord,
      correctGuessCount: room.correctGuessOrder.length,
    };
  }

  private generateUniqueRoomCode(): string {
    for (let attempt = 0; attempt < 25; attempt++) {
      let code = '';
      for (let i = 0; i < 6; i++) {
        code += ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
      }
      if (!this.codeToRoomId.has(code)) return code;
    }
    return `AB${Date.now().toString(36).slice(-4).toUpperCase()}`;
  }

  private persistRoomMeta(room: RoomRuntime): void {
    if (!isMongoReady()) return;
    if (room.status === 'finished') {
      void RoomModel.deleteOne({ roomId: room.roomId }).catch(() => undefined);
      return;
    }
    void RoomModel.updateOne(
      { roomId: room.roomId },
      {
        $set: {
          roomId: room.roomId,
          roomCode: room.roomCode,
          isPublic: room.isPublic,
          hostId: room.hostId,
          players: room.players,
          settings: room.settings,
          status: room.status,
        },
      },
      { upsert: true },
    ).catch(() => undefined);
  }

  private ensurePlayerRecord(playerId: string, nickname: string, avatar: PlayerAvatar) {
    const nowIso = new Date().toISOString();
    const existing = this.store.getPlayer(playerId);
    return this.store.upsertPlayer({
      playerId,
      nickname,
      avatar,
      isGuest: true,
      online: true,
      statistics: existing?.statistics ?? {
        gamesPlayed: 0,
        gamesWon: 0,
        totalPoints: 0,
        correctGuesses: 0,
        drawingsCompleted: 0,
        recentWordIds: [],
      },
      createdAt: existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
    });
  }

  createRoom(params: {
    socketId: string;
    playerId?: string;
    nickname: string;
    avatar?: Partial<PlayerAvatar>;
    isPublic?: boolean;
    settings?: Partial<RoomSettings>;
  }): { room: PublicRoomSnapshot; playerId: string } {
    // Leave any existing room first
    this.leaveBySocket(params.socketId);

    const playerId = params.playerId?.trim() || uuidv4();
    const nickname = sanitizeNickname(params.nickname);
    const avatar = sanitizeAvatar(params.avatar);
    this.ensurePlayerRecord(playerId, nickname, avatar);

    const roomId = uuidv4();
    const roomCode = this.generateUniqueRoomCode();
    const parsedSettings = RoomSettingsSchema.parse({
      ...(params.settings ?? {}),
      customWords: (params.settings?.customWords ?? []).filter(
        (word) => countWordCharacters(word) >= 2 && !isProfaneOrInvalid(word),
      ),
    });

    const hostPlayer: RoomPlayer = {
      playerId,
      socketId: params.socketId,
      nickname,
      avatar,
      score: 0,
      roundScore: 0,
      correctGuesses: 0,
      isHost: true,
      isReady: true,
      isSpectator: false,
      connected: true,
      hasGuessedThisTurn: false,
      disconnectedAt: null,
    };

    const room: RoomRuntime = {
      roomId,
      roomCode,
      isPublic: params.isPublic ?? false,
      hostId: playerId,
      status: 'waiting',
      settings: parsedSettings,
      players: [hostPlayer],
      currentRound: 0,
      totalRounds: parsedSettings.rounds,
      turnIndex: 0,
      turnOrder: [],
      currentDrawerId: null,
      timeLeft: 0,
      drawingStartedAt: 0,
      canvasHistory: [],
      drawingId: null,
      drawingLikeCount: 0,
      drawingDislikeCount: 0,
      lastRevealedWord: null,
      createdAt: new Date().toISOString(),
      secretWord: null,
      pendingChoices: [],
      pendingComboSources: new Map(),
      revealedIndices: new Set<number>(),
      hintRevealTimes: [],
      mixedLongWordChanceUsed: false,
      usedWordIds: new Set<string>(),
      usedCanonicalKeys: new Set<string>(),
      recentRoomWords: [],
      offeredWordIds: new Set<string>(),
      correctGuessOrder: [],
      phaseTimer: null,
      transitionTimer: null,
      emptyRoomTimer: null,
      disconnectTimers: new Map(),
      chatRateMap: new Map(),
    };

    this.rooms.set(roomId, room);
    this.codeToRoomId.set(roomCode, roomId);
    this.socketMember.set(params.socketId, { roomId, playerId });
    this.persistRoomMeta(room);

    return { room: this.toPublicSnapshot(room), playerId };
  }

  joinPublicMatchmaking(params: {
    socketId: string;
    playerId?: string;
    nickname: string;
    avatar?: Partial<PlayerAvatar>;
    region?: Region;
  }): { room: PublicRoomSnapshot; playerId: string; joinedExisting: boolean } {
    const preferredRegion = params.region ?? 'Both';

    const candidates = [...this.rooms.values()].filter((room) => {
      if (!room.isPublic || room.status === 'finished') return false;
      const existing = params.playerId && room.players.some((p) => p.playerId === params.playerId);
      return existing || room.players.filter((p) => !p.isSpectator).length < room.settings.maxPlayers;
    });
    const rank = (room: RoomRuntime) => {
      const reconnect = params.playerId && room.players.some((p) => p.playerId === params.playerId) ? 1 : 0;
      const running = room.status === 'waiting' ? 0 : 1;
      const regionMatch = preferredRegion === 'Both' || room.settings.region === 'Both' || room.settings.region === preferredRegion ? 1 : 0;
      const connected = room.players.filter((p) => !p.isSpectator && p.connected).length;
      return reconnect * 10000 + running * 1000 + regionMatch * 100 + connected;
    };
    candidates.sort((a, b) => rank(b) - rank(a));
    for (const target of candidates) {
      const res = this.joinRoom({
        socketId: params.socketId,
        roomCode: target.roomCode,
        playerId: params.playerId,
        nickname: params.nickname,
        avatar: params.avatar,
        asSpectator: false,
      });
      if (res.ok && res.room && res.playerId) {
        return { room: res.room, playerId: res.playerId, joinedExisting: true };
      }
    }

    const created = this.createRoom({
      socketId: params.socketId,
      playerId: params.playerId,
      nickname: params.nickname,
      avatar: params.avatar,
      isPublic: true,
      settings: { region: preferredRegion },
    });
    return { ...created, joinedExisting: false };
  }

  joinRoom(params: {
    socketId: string;
    roomCode: string;
    playerId?: string;
    nickname: string;
    avatar?: Partial<PlayerAvatar>;
    asSpectator?: boolean;
  }): {
    ok: boolean;
    error?: string;
    room?: PublicRoomSnapshot;
    playerId?: string;
    reconnected?: boolean;
    drawerSecret?: { word: string; alternatives: string[] };
    pendingChoices?: Array<{ wordId: string; word: string; difficulty: string; category: string }>;
  } {
    const code = params.roomCode.trim().toUpperCase();
    const roomId = this.codeToRoomId.get(code);
    if (!roomId) {
      return { ok: false, error: 'Room not found. Check the room code and try again.' };
    }
    const room = this.rooms.get(roomId);
    if (!room) {
      return { ok: false, error: 'Room no longer exists.' };
    }

    const requestedPid = params.playerId?.trim();
    const existingMember = requestedPid
      ? room.players.find((p) => p.playerId === requestedPid)
      : undefined;

    if (existingMember) {
      // Reconnection path
      const prevTimer = room.disconnectTimers.get(existingMember.playerId);
      if (prevTimer) {
        clearTimeout(prevTimer);
        room.disconnectTimers.delete(existingMember.playerId);
      }
      if (existingMember.socketId && existingMember.socketId !== params.socketId) {
        this.socketMember.delete(existingMember.socketId);
      }
      existingMember.socketId = params.socketId;
      existingMember.connected = true;
      existingMember.disconnectedAt = null;
      this.syncEmptyRoomCleanup(room);
      existingMember.nickname = sanitizeNickname(params.nickname || existingMember.nickname);
      if (params.avatar) {
        existingMember.avatar = sanitizeAvatar(params.avatar);
      }
      this.socketMember.set(params.socketId, { roomId, playerId: existingMember.playerId });
      this.ensurePlayerRecord(existingMember.playerId, existingMember.nickname, existingMember.avatar);

      let drawerSecret: { word: string; alternatives: string[] } | undefined;
      let pendingChoices:
        | Array<{ wordId: string; word: string; difficulty: string; category: string }>
        | undefined;

      if (room.currentDrawerId === existingMember.playerId) {
        if (room.status === 'drawing' && room.secretWord) {
          drawerSecret = {
            word: room.secretWord.canonicalWord,
            alternatives: room.secretWord.alternatives,
          };
        } else if (room.status === 'picking' && room.pendingChoices.length > 0) {
          pendingChoices = room.pendingChoices.map((c) => ({
            wordId: c.wordId,
            word: c.canonicalWord,
            difficulty: c.difficulty,
            category: c.category,
          }));
        }
      }


      return {
        ok: true,
        room: this.toPublicSnapshot(room),
        playerId: existingMember.playerId,
        reconnected: true,
        drawerSecret,
        pendingChoices,
      };
    }

    // Leave previous room if switching rooms
    this.leaveBySocket(params.socketId);

    const activePlayersCount = room.players.filter((p) => !p.isSpectator).length;
    const isSpectator = Boolean(params.asSpectator);
    if (!isSpectator && activePlayersCount >= room.settings.maxPlayers) {
      return { ok: false, error: `Room ${code} is full (${room.settings.maxPlayers}/${room.settings.maxPlayers}).` };
    }
    if (isSpectator && room.players.length >= 24) {
      return { ok: false, error: 'Spectator limit reached for this room.' };
    }

    const playerId = requestedPid || uuidv4();
    const nickname = sanitizeNickname(params.nickname);
    const avatar = sanitizeAvatar(params.avatar);
    this.ensurePlayerRecord(playerId, nickname, avatar);

    const newPlayer: RoomPlayer = {
      playerId,
      socketId: params.socketId,
      nickname,
      avatar,
      score: 0,
      roundScore: 0,
      correctGuesses: 0,
      isHost: false,
      isReady: false,
      isSpectator,
      connected: true,
      hasGuessedThisTurn: false,
      disconnectedAt: null,
    };

    room.players.push(newPlayer);
    this.syncEmptyRoomCleanup(room);
    if (!isSpectator && room.status !== 'waiting' && room.status !== 'finished') {
      if (!room.turnOrder.includes(playerId)) {
        room.turnOrder.push(playerId);
      }
    }
    this.socketMember.set(params.socketId, { roomId, playerId });
    this.persistRoomMeta(room);

    return {
      ok: true,
      room: this.toPublicSnapshot(room),
      playerId,
      reconnected: false,
    };
  }

  getSocketContext(socketId: string): { room: RoomRuntime; player: RoomPlayer } | null {
    const ref = this.socketMember.get(socketId);
    if (!ref) return null;
    const room = this.rooms.get(ref.roomId);
    if (!room) return null;
    const player = room.players.find((p) => p.playerId === ref.playerId);
    if (!player) return null;
    return { room, player };
  }

  async getDrawingLikeState(socketId: string): Promise<{
    roomId: string;
    drawingId: string | null;
    userId: string;
    liked: boolean;
    disliked: boolean;
    reacted: boolean;
    totalLikes: number;
    totalDislikes: number;
  } | null> {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return null;
    const { room, player } = ctx;
    if (!room.drawingId) {
      return {
        roomId: room.roomId,
        drawingId: null,
        userId: player.playerId,
        liked: false,
        disliked: false,
        reacted: false,
        totalLikes: 0,
        totalDislikes: 0,
      };
    }
    const summary = await this.store.getDrawingLikeSummary(room.drawingId, player.playerId);
    room.drawingLikeCount = summary.totalLikes;
    room.drawingDislikeCount = summary.totalDislikes;
    return {
      roomId: room.roomId,
      drawingId: room.drawingId,
      userId: player.playerId,
      ...summary,
    };
  }

  toggleReady(socketId: string, ready?: boolean): PublicRoomSnapshot | null {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return null;
    ctx.player.isReady = ready !== undefined ? ready : !ctx.player.isReady;
    this.emitRoomEvent(ctx.room.roomId, 'room_updated', this.toPublicSnapshot(ctx.room));
    return this.toPublicSnapshot(ctx.room);
  }

  updateProfile(
    socketId: string,
    patch: { nickname?: string; avatar?: Partial<PlayerAvatar> },
  ): PublicRoomSnapshot | null {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return null;
    if (patch.nickname && patch.nickname.trim()) {
      ctx.player.nickname = sanitizeNickname(patch.nickname);
    }
    if (patch.avatar) {
      ctx.player.avatar = sanitizeAvatar({ ...ctx.player.avatar, ...patch.avatar });
    }
    this.ensurePlayerRecord(ctx.player.playerId, ctx.player.nickname, ctx.player.avatar);
    this.emitRoomEvent(ctx.room.roomId, 'room_updated', this.toPublicSnapshot(ctx.room));
    return this.toPublicSnapshot(ctx.room);
  }

  setRoomVisibility(socketId: string, isPublic: boolean): { ok: boolean; error?: string; room?: PublicRoomSnapshot } {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'Not in a room' };
    if (ctx.player.playerId !== ctx.room.hostId) return { ok: false, error: 'Only the host can change room visibility' };
    ctx.room.isPublic = isPublic;
    this.persistRoomMeta(ctx.room);
    const snapshot = this.toPublicSnapshot(ctx.room);
    this.emitRoomEvent(ctx.room.roomId, 'room_updated', snapshot);
    return { ok: true, room: snapshot };
  }

  updateSettings(
    socketId: string,
    patch: Partial<RoomSettings>,
  ): { ok: boolean; error?: string; room?: PublicRoomSnapshot } {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'Not in a room' };
    if (ctx.player.playerId !== ctx.room.hostId) {
      return { ok: false, error: 'Only the host can change room settings' };
    }
    if (ctx.room.status !== 'waiting' && ctx.room.status !== 'finished') {
      return { ok: false, error: 'Cannot modify settings mid-game' };
    }

    const activeCount = ctx.room.players.filter((p) => !p.isSpectator).length;
    const cleanCustom =
      patch.customWords !== undefined
        ? patch.customWords
            .map((w) => w.trim())
            .filter((word) => countWordCharacters(word) >= 2 && !isProfaneOrInvalid(word))
        : ctx.room.settings.customWords;

    const merged = RoomSettingsSchema.safeParse({
      ...ctx.room.settings,
      ...patch,
      customWords: [...new Set(cleanCustom)],
    });

    if (!merged.success) {
      return { ok: false, error: 'Invalid room settings' };
    }
    if (merged.data.maxPlayers < activeCount) {
      return { ok: false, error: `maxPlayers cannot be below current player count (${activeCount})` };
    }

    ctx.room.settings = merged.data;
    ctx.room.totalRounds = merged.data.rounds;
    this.persistRoomMeta(ctx.room);
    const snap = this.toPublicSnapshot(ctx.room);
    this.emitRoomEvent(ctx.room.roomId, 'room_updated', snap);
    return { ok: true, room: snap };
  }

  kickPlayer(
    socketId: string,
    targetPlayerId: string,
  ): { ok: boolean; error?: string; kickedSocketId?: string | null } {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'Not in a room' };
    if (ctx.player.playerId !== ctx.room.hostId) {
      return { ok: false, error: 'Only the host can kick players' };
    }
    if (targetPlayerId === ctx.player.playerId) {
      return { ok: false, error: 'Host cannot kick themselves' };
    }

    const target = ctx.room.players.find((p) => p.playerId === targetPlayerId);
    if (!target) return { ok: false, error: 'Target player not found in room' };

    const kickedSocketId = target.socketId;
    if (kickedSocketId && this.io) {
      this.io.to(kickedSocketId).emit('kicked', {
        roomCode: ctx.room.roomCode,
        reason: 'Removed by room host',
      });
    }

    this.removePlayerFromRoom(ctx.room, targetPlayerId, 'kicked');
    return { ok: true, kickedSocketId };
  }

  startGame(socketId: string): { ok: boolean; error?: string } {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'Not in a room' };
    const { room, player } = ctx;
    if (player.playerId !== room.hostId) {
      return { ok: false, error: 'Only the room host can start the game' };
    }
    if (room.status !== 'waiting' && room.status !== 'finished') {
      return { ok: false, error: 'Game is already running' };
    }

    const activePlayers = room.players.filter((p) => !p.isSpectator && p.connected);
    if (activePlayers.length < 2) {
      return { ok: false, error: 'At least 2 connected players are required to start' };
    }

    this.beginRoomGame(room, activePlayers);
    return { ok: true };
  }

  private beginRoomGame(room: RoomRuntime, activePlayers: RoomPlayer[]): void {

    this.clearRoomTimers(room);
    room.currentRound = 1;
    room.totalRounds = room.settings.rounds;
    room.turnIndex = 0;
    room.turnOrder = activePlayers.map((p) => p.playerId);
    room.usedWordIds.clear();
    room.usedCanonicalKeys.clear();
    room.recentRoomWords = [];
    room.offeredWordIds.clear();
    room.mixedLongWordChanceUsed = false;
    room.canvasHistory = [];
    room.lastRevealedWord = null;

    for (const p of room.players) {
      p.score = 0;
      p.roundScore = 0;
      p.correctGuesses = 0;
      p.hasGuessedThisTurn = false;
    }

    this.emitRoomEvent(room.roomId, 'game_started', {
      room: this.toPublicSnapshot(room),
    });

    this.beginWordSelectionTurn(room);
  }

  playAgain(socketId: string): { ok: boolean; error?: string } {
    return this.startGame(socketId);
  }

  private clearRoomTimers(room: RoomRuntime): void {
    if (room.phaseTimer) {
      clearInterval(room.phaseTimer);
      room.phaseTimer = null;
    }
    if (room.transitionTimer) {
      clearTimeout(room.transitionTimer);
      room.transitionTimer = null;
    }
  }

  private beginWordSelectionTurn(room: RoomRuntime): void {
    this.clearRoomTimers(room);

    // Filter active eligible drawers from turnOrder
    const activeSet = new Set(
      room.players.filter((p) => !p.isSpectator && p.connected).map((p) => p.playerId),
    );

    if (activeSet.size < 2) {
      room.status = 'waiting';
      room.currentDrawerId = null;
      room.secretWord = null;
      room.pendingChoices = [];
      this.emitRoomEvent(room.roomId, 'room_updated', this.toPublicSnapshot(room));
      this.broadcastSystemMessage(room, 'Game paused: waiting for at least 2 active players.');
      return;
    }

    // Rebuild missing active players into turnOrder
    for (const pid of activeSet) {
      if (!room.turnOrder.includes(pid)) {
        room.turnOrder.push(pid);
      }
    }

    // Advance turnIndex to next connected non-spectator drawer
    let drawerId: string | null = null;
    while (room.turnIndex < room.turnOrder.length) {
      const candidateId = room.turnOrder[room.turnIndex];
      if (candidateId && activeSet.has(candidateId)) {
        drawerId = candidateId;
        break;
      }
      room.turnIndex++;
    }

    if (!drawerId) {
      // Next round or end game
      if (room.currentRound < room.totalRounds) {
        room.currentRound++;
        room.turnIndex = 0;
        this.beginWordSelectionTurn(room);
        return;
      }
      this.finishGame(room);
      return;
    }

    const drawer = room.players.find((p) => p.playerId === drawerId);
    if (!drawer) {
      room.turnIndex++;
      this.beginWordSelectionTurn(room);
      return;
    }

    // Select N word choices via WordSelector (Room + Player + Global non-repeat engine!)
    const playerIds = room.players.filter((p) => !p.isSpectator).map((p) => p.playerId);
    const isCombo = room.settings.gameMode === 'combination';
    const rareLongWordOpportunity =
      room.settings.difficulty === 'mixed' &&
      room.currentRound === room.totalRounds &&
      !room.mixedLongWordChanceUsed;
    if (rareLongWordOpportunity) room.mixedLongWordChanceUsed = true;
    const offerRareLongCombo = isCombo && rareLongWordOpportunity && Math.random() < 0.3;
    const { choices: rawChoices } = this.selector.selectWordChoices({
      roomId: room.roomId,
      count: isCombo ? room.settings.wordChoices * 2 : room.settings.wordChoices,
      settings: room.settings,
      usedWordIds: room.usedWordIds,
      usedCanonicalKeys: room.usedCanonicalKeys,
      offeredWordIds: room.offeredWordIds,
      playerIds,
      allowRareLongWord: !isCombo && rareLongWordOpportunity,
    });

    const comboSources = new Map<string, WordEntry[]>();
    let choices: WordEntry[] = rawChoices;
    if (isCombo && rawChoices.length >= 2) {
      const paired: WordEntry[] = [];
      const pairedIndexes = new Set<number>();
      let longComboOffered = false;
      for (let i = 0; i < rawChoices.length && paired.length < room.settings.wordChoices; i++) {
        if (pairedIndexes.has(i)) continue;
        const a = rawChoices[i]!;
        let partnerIndex = -1;
        for (let j = i + 1; j < rawChoices.length; j++) {
          if (pairedIndexes.has(j)) continue;
          const isLongCombo = countWordCharacters(`${a.canonicalWord} ${rawChoices[j]!.canonicalWord}`) > MAX_WORD_CHARACTERS;
          const mayOfferLongCombo = room.settings.difficulty === 'hard' || (offerRareLongCombo && !longComboOffered);
          if (isLongCombo && !mayOfferLongCombo) continue;
          partnerIndex = j;
          if (isLongCombo) longComboOffered = true;
          break;
        }
        if (partnerIndex < 0) continue;
        const b = rawChoices[partnerIndex]!;
        pairedIndexes.add(i);
        pairedIndexes.add(partnerIndex);
        const comboWord = `${a.canonicalWord} + ${b.canonicalWord}`;
        const comboId = `${a.wordId}+${b.wordId}`;
        paired.push({
          ...a,
          wordId: comboId,
          canonicalWord: comboWord,
          canonicalKey: canonicalKey(comboWord),
          alternatives: [
            `${a.canonicalWord} ${b.canonicalWord}`,
            `${b.canonicalWord} ${a.canonicalWord}`,
            `${b.canonicalWord} + ${a.canonicalWord}`,
          ],
          difficulty:
            countWordCharacters(comboWord) > MAX_WORD_CHARACTERS || a.difficulty === 'hard' || b.difficulty === 'hard'
              ? 'hard'
              : 'medium',
        });
        comboSources.set(comboId, [a, b]);
      }
      choices = paired;
    }

    if (choices.length === 0) {
      // Complete exhaustion fallback (extremely rare > 2,274 words played in one room)
      this.finishGame(room);
      return;
    }

    room.status = 'picking';
    room.currentDrawerId = drawer.playerId;
    room.drawingId = uuidv4();
    room.drawingLikeCount = 0;
    room.drawingDislikeCount = 0;
    room.secretWord = null;
    room.pendingChoices = choices;
    for (const choice of choices) room.offeredWordIds.add(choice.wordId);
    room.pendingComboSources = comboSources;
    room.revealedIndices.clear();
    room.hintRevealTimes = [];
    room.correctGuessOrder = [];
    room.canvasHistory = [];
    room.lastRevealedWord = null;
    room.timeLeft = Math.ceil(this.pickTimeoutMs / 1000);

    for (const p of room.players) {
      p.roundScore = 0;
      p.hasGuessedThisTurn = false;
    }

    const snapshot = this.toPublicSnapshot(room);
    this.emitRoomEvent(room.roomId, 'room_updated', snapshot);
    this.broadcastSystemMessage(
      room,
      `Round ${room.currentRound}/${room.totalRounds}: ${drawer.nickname} is choosing a Banglish word...`,
    );

    // Send secret choices ONLY to the drawer's socket!
    if (drawer.socketId && this.io) {
      this.io.to(drawer.socketId).emit('word_choices', {
        choices: choices.map((c) => ({
          wordId: c.wordId,
          word: c.canonicalWord,
          category: c.category,
          difficulty: c.difficulty,
        })),
        pickTimeoutSeconds: room.timeLeft,
      });
    }

    room.phaseTimer = setInterval(() => {
      if (room.status !== 'picking' || room.timeLeft <= 0) return;
      room.timeLeft = Math.max(0, room.timeLeft - 1);
      this.emitRoomEvent(room.roomId, 'timer_update', {
        timeLeft: room.timeLeft,
        status: room.status,
      });
    }, this.tickIntervalMs);
    room.phaseTimer.unref();

    room.transitionTimer = setTimeout(() => {
      if (room.status === 'picking' && room.currentDrawerId === drawer.playerId) {
        const autoChoice = room.pendingChoices[0];
        if (autoChoice) {
          this.activateChosenWord(room, autoChoice);
        }
      }
    }, this.pickTimeoutMs);
    room.transitionTimer.unref();
  }

  selectWord(
    socketId: string,
    wordIdOrWord: string,
  ): { ok: boolean; error?: string } {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'Not in a room' };
    const { room, player } = ctx;

    if (room.status !== 'picking') {
      return { ok: false, error: 'Not currently picking a word' };
    }
    if (player.playerId !== room.currentDrawerId) {
      return { ok: false, error: 'Only the current drawer can select the word' };
    }

    const match = room.pendingChoices.find(
      (c) =>
        c.wordId === wordIdOrWord ||
        normalizeText(c.canonicalWord) === normalizeText(wordIdOrWord),
    );
    if (!match) {
      return { ok: false, error: 'Selected word is not in your choices' };
    }

    this.activateChosenWord(room, match);
    return { ok: true };
  }

  private activateChosenWord(room: RoomRuntime, chosen: WordEntry): void {
    this.clearRoomTimers(room);

    const comboParts = room.pendingComboSources.get(chosen.wordId);
    room.status = 'drawing';
    room.secretWord = chosen;
    room.pendingChoices = [];
    room.pendingComboSources.clear();
    room.revealedIndices.clear();
    room.correctGuessOrder = [];
    room.canvasHistory = [];
    const markRecentRoomWord = (word: WordEntry) => {
      room.usedWordIds.add(word.wordId);
      room.usedCanonicalKeys.add(word.canonicalKey);
      room.recentRoomWords.push({ wordId: word.wordId, canonicalKey: word.canonicalKey });
      while (room.recentRoomWords.length > 100) {
        const expired = room.recentRoomWords.shift();
        if (!expired) break;
        room.usedWordIds.delete(expired.wordId);
        room.usedCanonicalKeys.delete(expired.canonicalKey);
      }
    };
    markRecentRoomWord(chosen);

    const activePlayerIds = room.players.filter((p) => !p.isSpectator).map((p) => p.playerId);
    if (comboParts && comboParts.length > 0) {
      for (const src of comboParts) {
        markRecentRoomWord(src);
        this.selector.markWordUsed(src, room.roomId, activePlayerIds);
      }
    } else {
      this.selector.markWordUsed(chosen, room.roomId, activePlayerIds);
    }

    room.timeLeft = room.settings.drawTime;
    room.drawingStartedAt = Date.now();
    room.hintRevealTimes = buildHintRevealSchedule(
      room.settings.drawTime,
      room.settings.hintCount,
      room.settings.gameMode,
    );

    // Send safe snapshot (masked hint only!) to room
    const snapshot = this.toPublicSnapshot(room);
    this.emitRoomEvent(room.roomId, 'round_started', snapshot);

    // Send actual secret word ONLY to drawer socket
    const drawer = room.players.find((p) => p.playerId === room.currentDrawerId);
    if (drawer?.socketId && this.io) {
      this.io.to(drawer.socketId).emit('drawer_secret_word', {
        word: chosen.canonicalWord,
        alternatives: chosen.alternatives,
        category: chosen.category,
        difficulty: chosen.difficulty,
      });
    }

    room.phaseTimer = setInterval(() => {
      if (room.status !== 'drawing') return;
      room.timeLeft -= 1;

      if (room.hintRevealTimes.includes(room.timeLeft) && room.secretWord) {
        this.revealOneHintLetter(room);
      }

      this.emitRoomEvent(room.roomId, 'timer_update', {
        timeLeft: Math.max(0, room.timeLeft),
        status: room.status,
      });

      if (room.timeLeft <= 0) {
        this.finishTurn(room, 'timeout');
      }
    }, this.tickIntervalMs);
    room.phaseTimer.unref();
  }

  private revealOneHintLetter(room: RoomRuntime): void {
    if (!room.secretWord || room.settings.gameMode === 'hidden' || room.settings.hintCount <= 0) return;
    const chars = [...room.secretWord.canonicalWord];
    const wordGroups: number[][] = [];
    let currentWord: number[] = [];
    for (let index = 0; index < chars.length; index++) {
      if (/[\p{L}\p{N}]/u.test(chars[index] ?? '')) {
        currentWord.push(index);
      } else if (currentWord.length > 0) {
        wordGroups.push(currentWord);
        currentWord = [];
      }
    }
    if (currentWord.length > 0) wordGroups.push(currentWord);

    const totalLetters = wordGroups.reduce((total, group) => total + group.length, 0);
    if (totalLetters <= 2) return;

    const maxRevealed = Math.max(1, Math.min(room.settings.hintCount, totalLetters - 2));
    if (room.revealedIndices.size >= maxRevealed) return;

    const candidates = wordGroups
      .map((indices) => ({
        indices: indices.filter((index) => !room.revealedIndices.has(index)),
        revealedCount: indices.filter((index) => room.revealedIndices.has(index)).length,
      }))
      .filter((group) => group.indices.length > 0);
    if (candidates.length === 0) return;

    // Distribute hints across words before revealing a second letter in any one word.
    const leastRevealed = Math.min(...candidates.map((group) => group.revealedCount));
    const leastRevealedGroups = candidates.filter((group) => group.revealedCount === leastRevealed);
    const selectedGroup = leastRevealedGroups[Math.floor(Math.random() * leastRevealedGroups.length)];
    const pick = selectedGroup?.indices[Math.floor(Math.random() * (selectedGroup.indices.length || 1))];
    if (pick !== undefined) {
      room.revealedIndices.add(pick);
      const masked = maskSecretWord(room.secretWord.canonicalWord, room.revealedIndices);
      this.emitRoomEvent(room.roomId, 'hint_update', masked);
    }
  }

  private finishTurn(room: RoomRuntime, reason: 'timeout' | 'all_guessed' | 'drawer_left'): void {
    this.clearRoomTimers(room);

    const revealed = room.secretWord?.canonicalWord ?? room.lastRevealedWord ?? '';
    room.status = 'round_end';
    room.lastRevealedWord = revealed;
    room.secretWord = null;
    room.pendingChoices = [];
    room.timeLeft = Math.max(1, Math.ceil(this.roundEndDelayMs / 1000));

    if (room.currentDrawerId) {
      this.store.incrementPlayerStats(room.currentDrawerId, { drawingsCompleted: 1 });
    }

    const roundScores = room.players
      .filter((p) => !p.isSpectator)
      .map((p) => ({
        playerId: p.playerId,
        nickname: p.nickname,
        roundScore: p.roundScore,
        score: p.score,
      }))
      .sort((a, b) => b.score - a.score);

    this.emitRoomEvent(room.roomId, 'round_ended', {
      word: revealed,
      reason,
      correctGuessCount: room.correctGuessOrder.length,
      roundScores,
      players: room.players.map((p) => ({ ...p })),
    });
    this.emitRoomEvent(room.roomId, 'leaderboard_update', {
      players: [...room.players].sort((a, b) => b.score - a.score),
    });

    if (revealed) {
      this.broadcastSystemMessage(room, `Time's up! The word was "${revealed}".`);
    }

    room.turnIndex += 1;
    room.phaseTimer = setInterval(() => {
      if (room.status !== 'round_end' || room.timeLeft <= 0) return;
      room.timeLeft = Math.max(0, room.timeLeft - 1);
      this.emitRoomEvent(room.roomId, 'timer_update', {
        timeLeft: room.timeLeft,
        status: room.status,
      });
    }, this.tickIntervalMs);
    room.phaseTimer.unref();

    room.transitionTimer = setTimeout(() => {
      if (this.rooms.has(room.roomId)) {
        this.beginWordSelectionTurn(room);
      }
    }, this.roundEndDelayMs);
    room.transitionTimer.unref();
  }

  private finishGame(room: RoomRuntime): void {
    this.clearRoomTimers(room);
    room.status = 'finished';
    room.currentDrawerId = null;
    room.secretWord = null;
    room.pendingChoices = [];
    room.pendingComboSources.clear();
    room.revealedIndices.clear();
    room.hintRevealTimes = [];
    room.chatRateMap.clear();
    room.canvasHistory = [];

    const ranked = [...room.players]
      .filter((p) => !p.isSpectator)
      .sort((a, b) => b.score - a.score);

    const winner = ranked[0] ?? null;

    for (const p of ranked) {
      const isWinner = winner !== null && p.playerId === winner.playerId && p.score > 0;
      this.store.incrementPlayerStats(p.playerId, {
        gamesPlayed: 1,
        gamesWon: isWinner ? 1 : 0,
        totalPoints: p.score,
        correctGuesses: p.correctGuesses,
      });
    }

    this.store.saveGameHistory({
      id: uuidv4(),
      roomId: room.roomId,
      roomCode: room.roomCode,
      players: ranked.map((p, idx) => ({
        playerId: p.playerId,
        nickname: p.nickname,
        score: p.score,
        correctGuesses: p.correctGuesses,
        rank: idx + 1,
      })),
      rounds: room.totalRounds,
      winnerId: winner?.playerId ?? null,
      winnerNickname: winner?.nickname ?? null,
      createdAt: new Date().toISOString(),
    });

    this.persistRoomMeta(room);

    this.emitRoomEvent(room.roomId, 'game_finished', {
      room: this.toPublicSnapshot(room),
      podium: ranked.slice(0, 3),
      standings: ranked,
      winner,
    });

    // Finished room & transient players are not needed once the game is over and everyone leaves or TTL expires.
    if (this.finishedRoomTtlMs > 0) {
      const cleanupTimer = setTimeout(() => {
        const current = this.rooms.get(room.roomId);
        if (current && current.status === 'finished') {
          this.destroyRoom(room.roomId);
        }
      }, this.finishedRoomTtlMs);
      cleanupTimer.unref();
      room.transitionTimer = cleanupTimer;
    }
  }

  handleDrawStroke(
    socketId: string,
    stroke: StrokeCommand,
  ): { ok: boolean; error?: string } {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'Not in a room' };
    const { room, player } = ctx;

    if (room.status !== 'drawing') {
      return { ok: false, error: 'Drawing is only allowed during active drawing phase' };
    }
    if (player.playerId !== room.currentDrawerId) {
      return { ok: false, error: 'Only the current drawer can draw' };
    }

    const sanitizedStroke: StrokeCommand = {
      id: stroke.id || uuidv4(),
      groupId: stroke.groupId,
      tool: stroke.tool,
      color: stroke.color.slice(0, 24),
      size: Math.max(1, Math.min(64, Number(stroke.size) || 4)),
      points: stroke.points.slice(0, 2500).map((pt) => ({
        x: Math.max(0, Math.min(1000, Number(pt.x) || 0)),
        y: Math.max(0, Math.min(1000, Number(pt.y) || 0)),
      })),
    };

    room.canvasHistory.push(sanitizedStroke);
    if (room.canvasHistory.length > 2500) {
      room.canvasHistory.shift();
    }

    if (this.io) {
      this.io.to(room.roomId).except(socketId).emit('drawing_update', {
        action: 'stroke',
        stroke: sanitizedStroke,
      });
    }
    return { ok: true };
  }

  handleUndoStroke(socketId: string): { ok: boolean; error?: string; canvasHistory?: StrokeCommand[] } {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'Not in a room' };
    if (ctx.room.status !== 'drawing' || ctx.player.playerId !== ctx.room.currentDrawerId) {
      return { ok: false, error: 'Only the active drawer can undo strokes' };
    }

    const last = ctx.room.canvasHistory.pop();
    if (!last) return { ok: true, canvasHistory: [...ctx.room.canvasHistory] };
    if (last.groupId) {
      ctx.room.canvasHistory = ctx.room.canvasHistory.filter((stroke) => stroke.groupId !== last.groupId);
    }
    this.emitRoomEvent(ctx.room.roomId, 'drawing_update', {
      action: 'undo',
      removedStrokeId: last.id,
      removedGroupId: last.groupId,
    });
    return { ok: true, canvasHistory: [...ctx.room.canvasHistory] };
  }

  handleClearCanvas(socketId: string): { ok: boolean; error?: string } {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'Not in a room' };
    if (ctx.room.status !== 'drawing' || ctx.player.playerId !== ctx.room.currentDrawerId) {
      return { ok: false, error: 'Only the active drawer can clear the canvas' };
    }

    ctx.room.canvasHistory = [];
    this.io?.to(ctx.room.roomId).except(socketId).emit('drawing_update', { action: 'clear', canvasHistory: [] });
    return { ok: true };
  }

  handleGuessOrChat(
    socketId: string,
    rawText: string,
  ): { ok: boolean; error?: string; result?: 'chat' | 'correct' | 'close' | 'blocked_spam' | 'blocked_leak' } {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'Not in a room' };
    const { room, player } = ctx;

    const text = rawText.trim().slice(0, 120);
    if (!text) return { ok: false, error: 'Empty message' };

    // Spam & repeated identical message protection
    const now = Date.now();
    const rate = room.chatRateMap.get(player.playerId) ?? {
      lastText: '',
      lastAt: 0,
      burstCount: 0,
      windowStart: now,
    };

    if (now - rate.windowStart > 4_000) {
      rate.burstCount = 0;
      rate.windowStart = now;
    }

    const normText = normalizeText(text);
    if (normText === rate.lastText && now - rate.lastAt < 3_000) {
      this.sendEphemeralSystem(socketId, 'Duplicate spam message blocked. Try a new guess!');
      return { ok: false, error: 'Spam: repeated identical message', result: 'blocked_spam' };
    }
    if (rate.burstCount >= 5) {
      this.sendEphemeralSystem(socketId, 'Slow down! Too many messages sent in a short time.');
      return { ok: false, error: 'Spam: rate limit exceeded', result: 'blocked_spam' };
    }

    rate.lastText = normText;
    rate.lastAt = now;
    rate.burstCount += 1;
    room.chatRateMap.set(player.playerId, rate);

    const secret = room.secretWord;
    const isDrawingActive = room.status === 'drawing' && secret !== null;

    // Prevent drawer from leaking the secret word in public chat!
    if (isDrawingActive && player.playerId === room.currentDrawerId) {
      const secretNorm = normalizeText(secret.canonicalWord);
      const leaksAnswer =
        isGuessExactMatch(text, secret.canonicalWord, secret.alternatives) ||
        (secretNorm.length >= 3 && normText.includes(secretNorm)) ||
        isGuessClose(text, secret.canonicalWord, secret.alternatives);

      if (leaksAnswer) {
        this.sendEphemeralSystem(socketId, 'You cannot reveal or hint the secret word in chat while drawing!');
        return { ok: false, error: 'Drawer cannot reveal secret word', result: 'blocked_leak' };
      }
    }

    // Active guess evaluation for eligible guessers
    if (
      isDrawingActive &&
      player.playerId !== room.currentDrawerId &&
      !player.isSpectator
    ) {
      if (player.hasGuessedThisTurn) {
        // Prevent already-guessed players from leaking the word in chat!
        if (isGuessExactMatch(text, secret.canonicalWord, secret.alternatives)) {
          this.sendEphemeralSystem(socketId, 'Shhh! You already guessed it — do not spoil it in chat.');
          return { ok: false, error: 'Cannot spoil answer after guessing', result: 'blocked_leak' };
        }
      } else {
        if (isGuessExactMatch(text, secret.canonicalWord, secret.alternatives)) {
          player.hasGuessedThisTurn = true;
          player.correctGuesses += 1;
          this.io?.to(socketId).emit('guessed_word_reveal', {
            word: secret.canonicalWord,
            alternatives: secret.alternatives,
            category: secret.category,
            difficulty: secret.difficulty,
          });
          const rankIdx = room.correctGuessOrder.length;
          room.correctGuessOrder.push(player.playerId);

          const isFirstCorrectGuess = rankIdx === 0;
          const drawTime = Math.max(1, room.settings.drawTime);
          const drawDurationMs = drawTime * 1000;
          const elapsedMs = Math.max(0, Date.now() - room.drawingStartedAt);
          const timeRemainingRatio = Math.max(0, Math.min(1, 1 - elapsedMs / drawDurationMs));
          const speedBonus = Math.max(25, Math.floor(timeRemainingRatio * CORRECT_GUESS_SPEED_POINTS));
          const firstGuessBonus = isFirstCorrectGuess ? FIRST_CORRECT_GUESS_BONUS : 0;
          const guesserPoints = speedBonus + firstGuessBonus;
          player.roundScore += guesserPoints;
          player.score += guesserPoints;

          // Reward the drawer once for every correct guess in this turn.
          const drawer = room.players.find((p) => p.playerId === room.currentDrawerId);
          let drawerPointsAwarded = 0;
          if (drawer && drawer.playerId !== player.playerId) {
            drawerPointsAwarded = DRAWER_POINTS_PER_CORRECT_GUESS;
            drawer.roundScore += drawerPointsAwarded;
            drawer.score += drawerPointsAwarded;
          }

          // IMPORTANT: Never reveal the secret word in public correct_guess broadcast!
          this.emitRoomEvent(room.roomId, 'correct_guess', {
            playerId: player.playerId,
            nickname: player.nickname,
            pointsAwarded: guesserPoints,
            speedBonus,
            firstGuessBonus,
            drawerPointsAwarded,
            rank: rankIdx + 1,
            players: room.players.map((p) => ({ ...p })),
          });

          this.emitRoomEvent(room.roomId, 'chat_message', {
            id: uuidv4(),
            playerId: player.playerId,
            nickname: player.nickname,
            text: `${player.nickname} guessed the word! (+${guesserPoints} points, ${speedBonus} speed bonus${firstGuessBonus ? ', first guess bonus' : ''}${drawerPointsAwarded ? ` · drawer +${drawerPointsAwarded}` : ''})`,
            type: 'correct',
            createdAt: now,
          } satisfies ChatMessage);

          this.emitRoomEvent(room.roomId, 'leaderboard_update', {
            players: [...room.players].sort((a, b) => b.score - a.score),
          });

          // End turn immediately if every connected active guesser has guessed
          const remainingGuessers = room.players.filter(
            (p) =>
              !p.isSpectator &&
              p.connected &&
              p.playerId !== room.currentDrawerId &&
              !p.hasGuessedThisTurn,
          );
          if (remainingGuessers.length === 0) {
            this.finishTurn(room, 'all_guessed');
          }

          return { ok: true, result: 'correct' };
        }

        if (isGuessClose(text, secret.canonicalWord, secret.alternatives)) {
          if (this.io) {
            this.io.to(socketId).emit('chat_message', {
              id: uuidv4(),
              playerId: player.playerId,
              nickname: player.nickname,
              text: `'${text}' is too close!`,
              type: 'guess_close',
              createdAt: now,
            } satisfies ChatMessage);
          }
          return { ok: true, result: 'close' };
        }
      }
    }

    // Standard safe public chat
    const cleanChat = isProfaneOrInvalid(text) ? '***' : text;
    this.emitRoomEvent(room.roomId, 'chat_message', {
      id: uuidv4(),
      playerId: player.playerId,
      nickname: player.nickname,
      text: cleanChat,
      type: 'chat',
      createdAt: now,
    } satisfies ChatMessage);

    return { ok: true, result: 'chat' };
  }

  async likeDrawing(
    socketId: string,
    details?: {
      roomId?: string;
      roomCode?: string;
      playerId?: string;
      drawerPlayerId?: string | null;
      round?: number;
      turnIndex?: number;
      drawingId?: string;
      liked?: boolean;
    },
  ): Promise<{
    ok: boolean;
    error?: string;
    message?: ChatMessage;
    drawingId?: string;
    liked?: boolean;
    disliked?: boolean;
    reacted?: boolean;
    totalLikes?: number;
    totalDislikes?: number;
  }> {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'You are not in a room' };
    const { room, player } = ctx;
    if (!this.io) return { ok: false, error: 'Realtime server is unavailable' };
    if (details?.roomId && details.roomId !== room.roomId) return { ok: false, error: 'Room changed. Please retry the like.' };
    if (details?.roomCode && details.roomCode.toUpperCase() !== room.roomCode) return { ok: false, error: 'Room changed. Please retry the like.' };
    if (details?.playerId && details.playerId !== player.playerId) return { ok: false, error: 'Player session changed. Please rejoin the room.' };
    if (details?.drawerPlayerId !== undefined && details.drawerPlayerId !== room.currentDrawerId) return { ok: false, error: 'The drawing turn changed. Please retry.' };
    if (details?.round !== undefined && details.round !== room.currentRound) return { ok: false, error: 'The round changed. Please retry.' };
    if (details?.turnIndex !== undefined && details.turnIndex !== room.turnIndex) return { ok: false, error: 'The drawing turn changed. Please retry.' };
    if (!room.drawingId || (details?.drawingId && details.drawingId !== room.drawingId)) return { ok: false, error: 'The drawing changed. Please retry.' };
    if (room.status !== 'drawing') return { ok: false, error: 'Likes are only available while someone is drawing' };
    if (player.isSpectator) return { ok: false, error: 'Spectators cannot like drawings' };
    if (player.playerId === room.currentDrawerId) return { ok: false, error: 'You cannot like your own drawing' };
    const liked = details?.liked ?? true;
    const drawer = room.players.find((p) => p.playerId === room.currentDrawerId);
    if (!drawer) return { ok: false, error: 'The drawer is no longer in this room' };

    let result: Awaited<ReturnType<DataStore['setDrawingReaction']>>;
    try {
      result = await this.store.setDrawingReaction({
        drawingId: room.drawingId,
        roomId: room.roomId,
        roomCode: room.roomCode,
        round: room.currentRound,
        turnIndex: room.turnIndex,
        drawerPlayerId: drawer.playerId,
        playerId: player.playerId,
        nickname: player.nickname,
      }, liked);
    } catch (error) {
      console.error('[DrawingLike] Persistence failed:', error);
      return { ok: false, error: 'Could not save your like. Please retry.' };
    }

    if (result.reacted && result.liked !== liked) {
      return {
        ok: false,
        error: 'You already reacted to this drawing.',
        drawingId: room.drawingId,
        liked: result.liked,
        disliked: result.disliked,
        reacted: true,
        totalLikes: result.totalLikes,
        totalDislikes: result.totalDislikes,
      };
    }

    room.drawingLikeCount = result.totalLikes;
    room.drawingDislikeCount = result.totalDislikes;
    let likeMessage: ChatMessage | undefined;
    if (result.changed) {
      if (result.liked) {
        drawer.score += 10;
        drawer.roundScore += 10;
        this.persistRoomMeta(room);
        this.emitRoomEvent(room.roomId, 'leaderboard_update', { players: room.players });
      }
      const reactionText = result.liked ? 'liked' : 'disliked';
      likeMessage = {
        id: uuidv4(),
        playerId: player.playerId,
        nickname: player.nickname,
        text: `${player.nickname} ${reactionText} the drawing`,
        type: result.liked ? 'like' : 'dislike',
        targetPlayerId: drawer.playerId,
        createdAt: Date.now(),
      };
      if (result.liked) this.emitRoomEvent(room.roomId, 'drawing_liked', likeMessage);
      this.emitRoomEvent(room.roomId, 'chat_message', likeMessage);
      this.emitRoomEvent(room.roomId, 'emoji_reaction', {
        id: uuidv4(),
        playerId: player.playerId,
        nickname: player.nickname,
        emoji: result.liked ? '👍' : '👎',
      });
    }

    const update = {
      drawingId: room.drawingId,
      roomId: room.roomId,
      totalLikes: result.totalLikes,
      userId: player.playerId,
      liked: result.liked,
      disliked: result.disliked,
      reacted: result.reacted,
      totalDislikes: result.totalDislikes,
    };
    this.emitRoomEvent(room.roomId, 'drawing:like_updated', update);
    return {
      ok: true,
      ...(likeMessage ? { message: likeMessage } : {}),
      drawingId: room.drawingId,
      liked: result.liked,
      disliked: result.disliked,
      reacted: result.reacted,
      totalLikes: result.totalLikes,
      totalDislikes: result.totalDislikes,
    };
  }

  sendReaction(socketId: string, emoji: string): boolean {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return false;
    const allowed = ['🔥', '👏', '😂', '😮', '❤️', '🎨', '🐟', '🥟', '👎'];
    if (!allowed.includes(emoji)) return false;

    this.emitRoomEvent(ctx.room.roomId, 'emoji_reaction', {
      id: uuidv4(),
      playerId: ctx.player.playerId,
      nickname: ctx.player.nickname,
      emoji,
    });
    return true;
  }

  leaveBySocket(socketId: string): void {
    const ref = this.socketMember.get(socketId);
    if (!ref) return;
    this.socketMember.delete(socketId);

    const room = this.rooms.get(ref.roomId);
    if (!room) return;
    this.removePlayerFromRoom(room, ref.playerId, 'left');
  }

  handleSocketDisconnect(socketId: string): void {
    this.onlineSockets.delete(socketId);
    const ref = this.socketMember.get(socketId);
    if (!ref) return;
    this.socketMember.delete(socketId);

    const room = this.rooms.get(ref.roomId);
    if (!room) return;
    const player = room.players.find((p) => p.playerId === ref.playerId);
    if (!player) return;

    player.connected = false;
    player.socketId = null;
    player.disconnectedAt = Date.now();

    const pRecord = this.store.getPlayer(player.playerId);
    if (pRecord) {
      pRecord.online = false;
    }

    this.syncEmptyRoomCleanup(room);

    // Transfer host immediately if host disconnected mid-room? Give short grace or transfer only when removed
    this.emitRoomEvent(room.roomId, 'room_updated', this.toPublicSnapshot(room));
    this.broadcastSystemMessage(room, `${player.nickname} disconnected (waiting for reconnect)...`);

    const timer = setTimeout(() => {
      room.disconnectTimers.delete(player.playerId);
      if (!player.connected && this.rooms.has(room.roomId)) {
        this.removePlayerFromRoom(room, player.playerId, 'timeout');
      }
    }, this.disconnectGraceMs);
    timer.unref();
    room.disconnectTimers.set(player.playerId, timer);

    // If the disconnected player was actively drawing, end their turn if not back within 8s? Or end immediately if desired; let grace timer handle waiting, or check connected count:
    const connectedActive = room.players.filter((p) => !p.isSpectator && p.connected);
    if (
      room.status === 'drawing' &&
      room.currentDrawerId === player.playerId &&
      connectedActive.length < 2
    ) {
      this.finishTurn(room, 'drawer_left');
    }
  }

  private removePlayerFromRoom(
    room: RoomRuntime,
    playerId: string,
    reason: 'left' | 'kicked' | 'timeout',
  ): void {
    const idx = room.players.findIndex((p) => p.playerId === playerId);
    if (idx === -1) return;
    const removed = room.players[idx];
    if (!removed) return;

    if (removed.socketId) {
      this.socketMember.delete(removed.socketId);
    }
    const timer = room.disconnectTimers.get(playerId);
    if (timer) {
      clearTimeout(timer);
      room.disconnectTimers.delete(playerId);
    }

    room.players.splice(idx, 1);
    this.pruneDepartedPlayerIfUnused(playerId, room.roomId);

    if (room.players.length === 0) {
      this.destroyRoom(room.roomId);
      return;
    }
    this.syncEmptyRoomCleanup(room);

    // Reassign host if needed
    if (room.hostId === playerId) {
      const nextHost =
        room.players.find((p) => !p.isSpectator && p.connected) ?? room.players[0];
      if (nextHost) {
        room.hostId = nextHost.playerId;
        nextHost.isHost = true;
        this.broadcastSystemMessage(room, `${nextHost.nickname} is now the room host!`);
      }
    }


    this.emitRoomEvent(room.roomId, 'player_left', {
      playerId,
      nickname: removed.nickname,
      reason,
      room: this.toPublicSnapshot(room),
    });

    if (
      (room.status === 'picking' || room.status === 'drawing') &&
      room.currentDrawerId === playerId
    ) {
      this.finishTurn(room, 'drawer_left');
      return;
    }

    const connectedActive = room.players.filter((p) => !p.isSpectator && p.connected);
    if ((room.status === 'picking' || room.status === 'drawing') && connectedActive.length < 2) {
      this.finishTurn(room, 'drawer_left');
    } else {
      this.persistRoomMeta(room);
    }
  }

  destroyRoom(roomId: string): boolean {
    const room = this.rooms.get(roomId);
    if (!room) return false;
    this.clearRoomTimers(room);
    if (room.emptyRoomTimer) {
      clearTimeout(room.emptyRoomTimer);
      room.emptyRoomTimer = null;
    }
    for (const t of room.disconnectTimers.values()) {
      clearTimeout(t);
    }
    room.disconnectTimers.clear();
    const removedIds: string[] = [];
    for (const p of room.players) {
      removedIds.push(p.playerId);
      if (p.socketId) {
        this.socketMember.delete(p.socketId);
      }
    }
    this.emitRoomEvent(roomId, 'kicked', {
      roomCode: room.roomCode,
      reason: 'Room closed',
    });
    this.codeToRoomId.delete(room.roomCode);
    this.rooms.delete(roomId);
    for (const pid of removedIds) {
      this.pruneDepartedPlayerIfUnused(pid);
    }
    if (isMongoReady()) {
      void RoomModel.deleteOne({ roomId }).catch(() => undefined);
    }
    return true;
  }

  destroyRoomByCode(roomCode: string): boolean {
    const rid = this.codeToRoomId.get(roomCode.toUpperCase());
    if (!rid) return false;
    return this.destroyRoom(rid);
  }

  disposeAll(): void {
    for (const rid of [...this.rooms.keys()]) {
      this.destroyRoom(rid);
    }
    this.onlineSockets.clear();
  }

  private broadcastSystemMessage(room: RoomRuntime, text: string): void {
    this.emitRoomEvent(room.roomId, 'chat_message', {
      id: uuidv4(),
      playerId: 'system',
      nickname: 'Aankibuki',
      text,
      type: 'system',
      createdAt: Date.now(),
    } satisfies ChatMessage);
  }

  private sendEphemeralSystem(socketId: string, text: string): void {
    if (!this.io) return;
    this.io.to(socketId).emit('chat_message', {
      id: uuidv4(),
      playerId: 'system',
      nickname: 'Aankibuki',
      text,
      type: 'system',
      createdAt: Date.now(),
    } satisfies ChatMessage);
  }

  private emitRoomEvent(roomId: string, event: string, payload: unknown): void {
    if (!this.io) return;
    this.io.to(roomId).emit(event, payload);
  }
}

export const gameManager = new GameManager();
