import type {
  ApprovalStatus,
  CategoryInfo,
  Difficulty,
  DiscoveryRunLog,
  PublicRoomSummary,
  Region,
  WordCategory,
  WordEngineAdminConfig,
  WordEntry,
} from '../types';

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';

function getAdminToken(): string | null {
  return sessionStorage.getItem('aankibuki_admin_token');
}

export function setAdminToken(token: string | null): void {
  if (token) {
    sessionStorage.setItem('aankibuki_admin_token', token);
  } else {
    sessionStorage.removeItem('aankibuki_admin_token');
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init?.headers as Record<string, string> | undefined) ?? {}),
  };
  const token = getAdminToken();
  if (token && url.includes('/api/admin')) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${url}`, {
    ...init,
    headers,
  });

  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error ?? `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  getHealth: () =>
    requestJson<{
      status: string;
      approvedWordCount: number;
      totalWordCount: number;
      onlinePlayers: number;
      mongoConnected: boolean;
      redisConnected: boolean;
    }>('/api/health'),

  getMeta: () =>
    requestJson<{
      onlinePlayers: number;
      registeredGuests: number;
      publicRooms: PublicRoomSummary[];
      categories: CategoryInfo[];
    }>('/api/meta'),

  getCategories: () =>
    requestJson<{
      totalApproved: number;
      autoDiscoveryEnabled?: boolean;
      autoApproveEnabled?: boolean;
      trendingOnlineWords?: Array<{ word: string; category: WordCategory; source: string }>;
      categories: CategoryInfo[];
    }>('/api/words/categories'),

  getGlobalLeaderboard: () =>
    requestJson<{
      topPlayers: Array<{
        playerId: string;
        nickname: string;
        avatar: { presetId: string; bgColor: string; accentColor: string; accessory: string };
        totalPoints: number;
        gamesPlayed: number;
        gamesWon: number;
        correctGuesses: number;
      }>;
      recentGames: Array<{
        id: string;
        roomCode: string;
        rounds: number;
        winnerNickname: string | null;
        createdAt: string;
      }>;
    }>('/api/leaderboard/global'),

  adminLogin: (username: string, password: string) =>
    requestJson<{ token: string; user: { userId: string; username: string; role: string } }>(
      '/api/admin/login',
      {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      },
    ),

  adminOverview: () =>
    requestJson<{
      totalRegisteredPlayers: number;
      onlinePlayers: number;
      activeRooms: Array<{
        roomId: string;
        roomCode: string;
        isPublic: boolean;
        status: string;
        playerCount: number;
        currentRound: number;
        totalRounds: number;
        usedWordCount: number;
        createdAt: string;
      }>;
      wordStats: {
        total: number;
        approved: number;
        pending: number;
        rejected: number;
        enabled: number;
        neverUsed: number;
        totalUsages: number;
        duplicateKeys: number;
      };
      categoryCounts: Record<string, number>;
      engineConfig: WordEngineAdminConfig;
      scheduler: {
        enabled: boolean;
        dailyDiscoveryCron: string;
        weeklyMaintenanceCron: string;
        lastDiscoveryRunAt: string | null;
        lastMaintenanceRunAt: string | null;
      };
      discoveryLogs: DiscoveryRunLog[];
      bannedTerms: string[];
      recentWords: Array<{
        word: WordEntry | null;
        record: { id: string; wordId: string; roomId: string; usedAt: string };
      }>;
      errorLogs: Array<{ id: string; timestamp: string; scope: string; message: string }>;
    }>('/api/admin/overview'),

  adminWords: (params: {
    search?: string;
    category?: string;
    difficulty?: Difficulty | 'all';
    region?: Region | 'all';
    approvalStatus?: ApprovalStatus | 'all';
    limit?: number;
    offset?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.category && params.category !== 'all') qs.set('category', params.category);
    if (params.difficulty && params.difficulty !== 'all') qs.set('difficulty', params.difficulty);
    if (params.region && params.region !== 'all') qs.set('region', params.region);
    if (params.approvalStatus && params.approvalStatus !== 'all') {
      qs.set('approvalStatus', params.approvalStatus);
    }
    qs.set('limit', String(params.limit ?? 60));
    qs.set('offset', String(params.offset ?? 0));
    return requestJson<{ words: WordEntry[]; total: number }>(`/api/admin/words?${qs.toString()}`);
  },

  adminAddWord: (body: {
    word: string;
    alternatives?: string[];
    category: WordCategory;
    difficulty: Difficulty;
    region: Region;
    approved: boolean;
  }) =>
    requestJson<{ word: WordEntry }>('/api/admin/words', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  adminUpdateWord: (
    wordId: string,
    patch: Partial<{
      canonicalWord: string;
      alternatives: string[];
      category: WordCategory;
      difficulty: Difficulty;
      region: Region;
      approvalStatus: ApprovalStatus;
      enabled: boolean;
    }>,
  ) =>
    requestJson<{ word: WordEntry }>(`/api/admin/words/${encodeURIComponent(wordId)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  adminBulkAction: (wordIds: string[], action: 'approve' | 'reject' | 'enable' | 'disable' | 'delete') =>
    requestJson<{ affected: number }>('/api/admin/words/bulk-action', {
      method: 'POST',
      body: JSON.stringify({ wordIds, action }),
    }),

  adminDeleteWord: (wordId: string) =>
    requestJson<{ ok: boolean }>(`/api/admin/words/${encodeURIComponent(wordId)}`, {
      method: 'DELETE',
    }),

  adminDeduplicate: () =>
    requestJson<{ removedCount: number }>('/api/admin/words/deduplicate', { method: 'POST' }),

  adminTriggerDiscovery: () =>
    requestJson<{ log: DiscoveryRunLog }>('/api/admin/discovery/trigger', { method: 'POST' }),

  adminUpdateSettings: (cfg: Partial<WordEngineAdminConfig>) =>
    requestJson<{ engineConfig: WordEngineAdminConfig }>('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(cfg),
    }),

  adminAddBannedTerm: (term: string) =>
    requestJson<{ bannedTerms: string[] }>('/api/admin/banned-words', {
      method: 'POST',
      body: JSON.stringify({ term }),
    }),

  adminRemoveBannedTerm: (term: string) =>
    requestJson<{ bannedTerms: string[] }>(`/api/admin/banned-words/${encodeURIComponent(term)}`, {
      method: 'DELETE',
    }),

  adminCloseRoom: (roomCode: string) =>
    requestJson<{ ok: boolean }>(`/api/admin/rooms/${encodeURIComponent(roomCode)}`, {
      method: 'DELETE',
    }),
};
