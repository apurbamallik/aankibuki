export const WORD_CATEGORIES = [
  'Bengali Food',
  'Kolkata Special',
  'Bengali Culture',
  'Bengali Festivals',
  'Bengali Relationships',
  'Bengali Slang',
  'Trending Bengali Expressions',
  'Popular Internet Memes',
  'Bengali Movies',
  'Bengali Celebrities',
  'Sports',
  'Famous Places',
  'Animals',
  'Birds',
  'Everyday Objects',
  'Household Items',
  'Professions',
  'Transportation',
  'Nature',
  'Historical Personalities',
  'Mythological Characters',
  'Bengali Literature',
  'Popular Fictional Characters',
  'Funny Phrases',
  'Modern Youth Vocabulary',
] as const;

export type WordCategory = (typeof WORD_CATEGORIES)[number];
export type Difficulty = 'easy' | 'medium' | 'hard';
export type RoomDifficulty = Difficulty | 'mixed';
export type Region = 'West Bengal' | 'Bangladesh' | 'Both';
export type ApprovalStatus = 'approved' | 'pending' | 'rejected';
export type GameMode = 'normal' | 'hidden' | 'combination';
export type WordSource =
  | 'curated'
  | 'wikipedia'
  | 'wikidata'
  | 'wiktionary'
  | 'google_trends'
  | 'wikimedia_trending'
  | 'ai_suggested'
  | 'custom';

export interface WordEntry {
  wordId: string;
  canonicalWord: string;
  canonicalKey: string;
  alternatives: string[];
  category: WordCategory;
  difficulty: Difficulty;
  region: Region;
  source: WordSource;
  approvalStatus: ApprovalStatus;
  enabled: boolean;
  confidence: number;
  usageCount: number;
  lastUsedAt: string | null;
  createdAt: string;
}

export interface PlayerAvatar {
  presetId: string;
  bgColor: string;
  accentColor: string;
  accessory: string;
}

export interface PlayerStatistics {
  gamesPlayed: number;
  gamesWon: number;
  totalPoints: number;
  correctGuesses: number;
  drawingsCompleted: number;
  recentWordIds: string[];
}

export interface PlayerRecord {
  playerId: string;
  nickname: string;
  avatar: PlayerAvatar;
  isGuest: boolean;
  online: boolean;
  statistics: PlayerStatistics;
  createdAt: string;
  updatedAt: string;
}

export interface RoomSettings {
  rounds: number;
  drawTime: number;
  difficulty: RoomDifficulty;
  wordChoices: number;
  hintCount: number;
  gameMode: GameMode;
  maxPlayers: number;
  categories: WordCategory[];
  customWords: string[];
  useCustomWordsOnly: boolean;
  region: Region;
  allowCategoryFallback: boolean;
}

export interface RoomPlayer {
  playerId: string;
  socketId: string | null;
  nickname: string;
  avatar: PlayerAvatar;
  score: number;
  roundScore: number;
  correctGuesses: number;
  isHost: boolean;
  isReady: boolean;
  isSpectator: boolean;
  connected: boolean;
  hasGuessedThisTurn: boolean;
  disconnectedAt: number | null;
}

export type RoomStatus = 'waiting' | 'picking' | 'drawing' | 'round_end' | 'finished';

export type DrawTool = 'pencil' | 'brush' | 'eraser' | 'fill';

export interface DrawPoint {
  x: number;
  y: number;
}

export interface StrokeCommand {
  id: string;
  groupId?: string;
  tool: DrawTool;
  color: string;
  size: number;
  points: DrawPoint[];
}

export interface ChatMessage {
  id: string;
  playerId: string;
  nickname: string;
  text: string;
  type: 'chat' | 'guess_close' | 'correct' | 'system' | 'like' | 'dislike';
  targetPlayerId?: string;
  createdAt: number;
}

export interface PublicRoomSnapshot {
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
  currentDrawerId: string | null;
  wordHint: string;
  wordLengthGroups: number[];
  timeLeft: number;
  usedWordCount: number;
  canvasHistory: StrokeCommand[];
  lastRevealedWord: string | null;
  correctGuessCount: number;
  drawingId?: string | null;
  drawingLikeCount?: number;
  drawingDislikeCount?: number;
}

export interface WordUsageHistoryRecord {
  id: string;
  wordId: string;
  canonicalKey: string;
  roomId: string;
  playerIds: string[];
  usedAt: string;
}

export interface GameHistoryRecord {
  id: string;
  roomId: string;
  roomCode: string;
  players: Array<{
    playerId: string;
    nickname: string;
    score: number;
    correctGuesses: number;
    rank: number;
  }>;
  rounds: number;
  winnerId: string | null;
  winnerNickname: string | null;
  createdAt: string;
}

export interface AdminUserRecord {
  userId: string;
  username: string;
  passwordHash: string;
  role: 'superadmin' | 'moderator';
  permissions: string[];
  createdAt: string;
}

export interface WordEngineAdminConfig {
  noRepeatWithinRoom: boolean;
  recentWordCooldownMinutes: number;
  playerHistoryDurationHours: number;
  globalRotationEnabled: boolean;
  minAvailableWordPool: number;
  maxWordsPerCategory: number; // 0 = unlimited
  autoApproveValidatedDiscovery: boolean;
  discoveryIntervalMinutes: number;
}

export interface DiscoveryRunLog {
  id: string;
  startedAt: string;
  finishedAt: string;
  sourceSummary: Record<string, number>;
  discoveredCount: number;
  queuedPendingCount: number;
  skippedDuplicateCount: number;
  status: 'success' | 'partial' | 'offline_fallback';
  error?: string;
}
