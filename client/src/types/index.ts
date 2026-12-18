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
export type RoomStatus = 'waiting' | 'picking' | 'drawing' | 'round_end' | 'finished';
export type DrawTool = 'pencil' | 'brush' | 'eraser' | 'fill';

export interface PlayerAvatar {
  presetId: string;
  bgColor: string;
  accentColor: string;
  accessory: string;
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

export interface WordChoice {
  wordId: string;
  word: string;
  category: WordCategory;
  difficulty: Difficulty;
}

export interface CategoryInfo {
  name: WordCategory;
  count: number;
  samples?: string[];
}

export interface PublicRoomSummary {
  roomId: string;
  roomCode: string;
  playerCount: number;
  maxPlayers: number;
  status: RoomStatus;
  region: Region;
  categories: WordCategory[];
}

export interface WordEntry {
  wordId: string;
  canonicalWord: string;
  canonicalKey: string;
  alternatives: string[];
  category: WordCategory;
  difficulty: Difficulty;
  region: Region;
  source: string;
  approvalStatus: ApprovalStatus;
  enabled: boolean;
  confidence: number;
  usageCount: number;
  lastUsedAt: string | null;
  createdAt: string;
}

export interface WordEngineAdminConfig {
  noRepeatWithinRoom: boolean;
  recentWordCooldownMinutes: number;
  playerHistoryDurationHours: number;
  globalRotationEnabled: boolean;
  minAvailableWordPool: number;
  maxWordsPerCategory: number;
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

export interface EditionPreset {
  id: string;
  label: string;
  badge: string;
  region: Region;
  categories: WordCategory[];
  description: string;
}

export const EDITION_PRESETS: EditionPreset[] = [
  {
    id: 'all',
    label: 'Full Bangla Adda',
    badge: 'All 25 Packs',
    region: 'Both',
    categories: [...WORD_CATEGORIES],
    description: 'Every West Bengal & Bangladesh favorite mixed together.',
  },
  {
    id: 'durga-puja',
    label: 'Durga Puja Special',
    badge: 'Festival Pack',
    region: 'Both',
    categories: ['Bengali Festivals', 'Bengali Food', 'Bengali Culture', 'Mythological Characters'],
    description: 'Dhunuchi, pandal hopping, bhog, sindoor khela, and Mahishasurmardini!',
  },
  {
    id: 'kolkata',
    label: 'Kolkata Edition',
    badge: 'City of Joy',
    region: 'West Bengal',
    categories: ['Kolkata Special', 'Bengali Food', 'Transportation', 'Famous Places', 'Bengali Movies'],
    description: 'Howrah Bridge, Yellow Taxi, Coffee House, Tram & Park Street vibes.',
  },
  {
    id: 'food',
    label: 'Food Edition',
    badge: 'Mishti & Adda',
    region: 'Both',
    categories: ['Bengali Food'],
    description: 'Fuchka, Jhalmuri, Rosogolla, Mishti Doi, Shorshe Ilish & street snacks!',
  },
  {
    id: 'memes',
    label: 'Bangla Memes & Adda',
    badge: 'Trendy & Funny',
    region: 'Both',
    categories: ['Popular Internet Memes', 'Bengali Slang', 'Trending Bengali Expressions', 'Funny Phrases'],
    description: 'Lyadh, Aantel, Khela Hobe, Chaap Nish Na & classic Banglish internet humor.',
  },
];
