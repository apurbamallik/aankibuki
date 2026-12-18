import mongoose, { Schema } from 'mongoose';
import { WORD_CATEGORIES } from '../types.js';

const AvatarSchema = new Schema(
  {
    presetId: { type: String, required: true, default: 'baul' },
    bgColor: { type: String, required: true, default: '#F59E0B' },
    accentColor: { type: String, required: true, default: '#D93829' },
    accessory: { type: String, required: true, default: 'none' },
  },
  { _id: false },
);

const PlayerSchema = new Schema(
  {
    playerId: { type: String, required: true, unique: true, index: true },
    nickname: { type: String, required: true, trim: true, maxlength: 24 },
    avatar: { type: AvatarSchema, required: true },
    isGuest: { type: Boolean, default: true },
    online: { type: Boolean, default: true },
    statistics: {
      gamesPlayed: { type: Number, default: 0 },
      gamesWon: { type: Number, default: 0 },
      totalPoints: { type: Number, default: 0 },
      correctGuesses: { type: Number, default: 0 },
      drawingsCompleted: { type: Number, default: 0 },
      recentWordIds: { type: [String], default: [] },
    },
  },
  { timestamps: true, collection: 'Players' },
);

const RoomSchema = new Schema(
  {
    roomId: { type: String, required: true, unique: true, index: true },
    roomCode: { type: String, required: true, unique: true, index: true },
    isPublic: { type: Boolean, default: true, index: true },
    hostId: { type: String, required: true },
    players: { type: [Schema.Types.Mixed], default: [] },
    settings: { type: Schema.Types.Mixed, required: true },
    status: {
      type: String,
      enum: ['waiting', 'picking', 'drawing', 'round_end', 'finished'],
      default: 'waiting',
      index: true,
    },
  },
  { timestamps: true, collection: 'Rooms' },
);

const DrawingLikeSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    drawingId: { type: String, required: true },
    userId: { type: String, required: true },
    liked: { type: Boolean, required: true },
    roomId: { type: String, required: true, index: true },
    roomCode: { type: String, required: true, index: true },
    round: { type: Number, required: true },
    turnIndex: { type: Number, default: 0, index: true },
    drawerPlayerId: { type: String, default: null },
    playerId: { type: String, required: true },
    nickname: { type: String, required: true },
    text: { type: String, default: '' },
    targetPlayerId: { type: String, default: null },
    createdAt: { type: Date, required: true, index: true },
  },
  { timestamps: false, collection: 'DrawingLikes' },
);
DrawingLikeSchema.index(
  { drawingId: 1, userId: 1 },
  {
    unique: true,
    name: 'uniq_drawing_like_user',
    partialFilterExpression: { drawingId: { $type: 'string' }, userId: { $type: 'string' } },
  },
);

const WordSchema = new Schema(
  {
    wordId: { type: String, required: true, unique: true, index: true },
    canonicalWord: { type: String, required: true, trim: true },
    canonicalKey: { type: String, required: true, index: true },
    alternatives: { type: [String], default: [] },
    category: { type: String, enum: WORD_CATEGORIES, required: true, index: true },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], required: true, index: true },
    region: { type: String, enum: ['West Bengal', 'Bangladesh', 'Both'], default: 'Both' },
    source: {
      type: String,
      enum: [
        'curated',
        'wikipedia',
        'wikidata',
        'wiktionary',
        'google_trends',
        'wikimedia_trending',
        'ai_suggested',
        'custom',
      ],
      default: 'curated',
    },
    approvalStatus: {
      type: String,
      enum: ['approved', 'pending', 'rejected'],
      default: 'approved',
      index: true,
    },
    enabled: { type: Boolean, default: true, index: true },
    confidence: { type: Number, default: 1.0 },
    usageCount: { type: Number, default: 0, index: true },
    lastUsedAt: { type: Date, default: null, index: true },
  },
  { timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' }, collection: 'Words' },
);

WordSchema.index({ approvalStatus: 1, enabled: 1, category: 1, difficulty: 1 });
WordSchema.index({ usageCount: 1, lastUsedAt: 1 });
WordSchema.index({ canonicalWord: 1 });

const WordUsageHistorySchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    wordId: { type: String, required: true, index: true },
    canonicalKey: { type: String, required: true, index: true },
    roomId: { type: String, required: true, index: true },
    playerIds: { type: [String], default: [], index: true },
    usedAt: { type: Date, default: Date.now, index: true },
  },
  { collection: 'WordUsageHistory' },
);

WordUsageHistorySchema.index({ roomId: 1, wordId: 1 });
WordUsageHistorySchema.index({ playerIds: 1, usedAt: -1 });

const GameHistorySchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    roomId: { type: String, required: true, index: true },
    roomCode: { type: String, required: true },
    players: { type: [Schema.Types.Mixed], default: [] },
    rounds: { type: Number, required: true },
    winnerId: { type: String, default: null },
    winnerNickname: { type: String, default: null },
  },
  { timestamps: { createdAt: 'createdAt', updatedAt: false }, collection: 'GameHistory' },
);

const AdminUserSchema = new Schema(
  {
    userId: { type: String, required: true, unique: true },
    username: { type: String, required: true, unique: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['superadmin', 'moderator'], default: 'superadmin' },
    permissions: { type: [String], default: ['*'] },
  },
  { timestamps: { createdAt: 'createdAt', updatedAt: false }, collection: 'AdminUsers' },
);

const DiscoveryLogSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    startedAt: { type: String, required: true },
    finishedAt: { type: String, required: true },
    sourceSummary: { type: Schema.Types.Mixed, default: {} },
    discoveredCount: { type: Number, default: 0 },
    queuedPendingCount: { type: Number, default: 0 },
    skippedDuplicateCount: { type: Number, default: 0 },
    status: { type: String, enum: ['success', 'partial', 'offline_fallback'], required: true },
    error: { type: String },
  },
  { collection: 'DiscoveryLogs' },
);

function getOrCreateModel<T extends Record<string, unknown>>(
  name: string,
  schema: Schema,
): mongoose.Model<T> {
  const existing = mongoose.models[name] as mongoose.Model<T> | undefined;
  return existing ?? mongoose.model<T>(name, schema);
}

export type AnyDoc = Record<string, unknown>;

export const PlayerModel = getOrCreateModel<AnyDoc>('Players', PlayerSchema);
export const RoomModel = getOrCreateModel<AnyDoc>('Rooms', RoomSchema);
export const DrawingLikeModel = getOrCreateModel<AnyDoc>('DrawingLikes', DrawingLikeSchema);
export const WordModel = getOrCreateModel<AnyDoc>('Words', WordSchema);
export const WordUsageHistoryModel = getOrCreateModel<AnyDoc>(
  'WordUsageHistory',
  WordUsageHistorySchema,
);
export const GameHistoryModel = getOrCreateModel<AnyDoc>('GameHistory', GameHistorySchema);
export const AdminUserModel = getOrCreateModel<AnyDoc>('AdminUsers', AdminUserSchema);
export const DiscoveryLogModel = getOrCreateModel<AnyDoc>('DiscoveryLogs', DiscoveryLogSchema);
