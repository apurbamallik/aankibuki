import { v4 as uuidv4 } from 'uuid';
import { DataStore, dataStore as defaultStore } from '../repositories/dataStore.js';
import { RoomSettings, WordCategory, WordEntry } from '../types.js';
import { canonicalKey, isProfaneOrInvalid } from '../utils/wordNormalize.js';
import { expandAlternatives } from './wordValidator.js';

export interface WordSelectionInput {
  roomId: string;
  count: number;
  settings: RoomSettings;
  usedWordIds: ReadonlySet<string>;
  usedCanonicalKeys: ReadonlySet<string>;
  playerIds: string[];
}

export interface WordSelectionOutput {
  choices: WordEntry[];
  exhaustedFallbackUsed: boolean;
}

function fisherYatesSample<T>(items: T[], take: number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    const swap = arr[j];
    if (tmp !== undefined && swap !== undefined) {
      arr[i] = swap;
      arr[j] = tmp;
    }
  }
  return arr.slice(0, take);
}

function buildCustomWordEntries(
  customWords: string[],
  store: DataStore,
): WordEntry[] {
  const out: WordEntry[] = [];
  const seen = new Set<string>();
  const nowIso = new Date().toISOString();

  for (const raw of customWords) {
    const trimmed = raw.trim();
    if (!trimmed || isProfaneOrInvalid(trimmed) || store.isTermBanned(trimmed)) continue;
    const key = canonicalKey(trimmed);
    if (!key || seen.has(key)) continue;
    seen.add(key);

    out.push({
      wordId: `custom:${key}:${uuidv4().slice(0, 8)}`,
      canonicalWord: trimmed,
      canonicalKey: key,
      alternatives: expandAlternatives(trimmed),
      category: 'Bengali Culture',
      difficulty: 'medium',
      region: 'Both',
      source: 'custom',
      approvalStatus: 'approved',
      enabled: true,
      confidence: 1,
      usageCount: 0,
      lastUsedAt: null,
      createdAt: nowIso,
    });
  }
  return out;
}

export class WordSelector {
  constructor(private readonly store: DataStore = defaultStore) {}

  selectWordChoices(input: WordSelectionInput): WordSelectionOutput {
    const config = this.store.getEngineConfig();
    const enforceNoRoomRepeat = config.noRepeatWithinRoom;

    const isUnusedInRoom = (w: WordEntry): boolean => {
      if (!enforceNoRoomRepeat) return true;
      return !input.usedWordIds.has(w.wordId) && !input.usedCanonicalKeys.has(w.canonicalKey);
    };

    const customPool = buildCustomWordEntries(input.settings.customWords, this.store).filter(isUnusedInRoom);

    if (input.settings.useCustomWordsOnly && input.settings.customWords.length > 0) {
      return {
        choices: fisherYatesSample(customPool, input.count),
        exhaustedFallbackUsed: false,
      };
    }

    const baseCategoryPool: WordEntry[] =
      input.settings.categories.length > 0
        ? this.collectFromCategories(input.settings.categories)
        : this.store.getApprovedEnabledWords();

    // Always exclude words already used inside this room
    const unusedInRoomCategoryPool = baseCategoryPool.filter(isUnusedInRoom);

    const matchesRegion = (w: WordEntry): boolean => {
      if (input.settings.region === 'Both') return true;
      return w.region === 'Both' || w.region === input.settings.region;
    };

    const matchesDifficulty = (w: WordEntry): boolean => {
      if (input.settings.difficulty === 'mixed') return true;
      return w.difficulty === input.settings.difficulty;
    };

    // Stage 1: strict categories + difficulty + region
    let pool = unusedInRoomCategoryPool.filter((w) => matchesRegion(w) && matchesDifficulty(w));
    let exhaustedFallbackUsed = false;

    // Stage 2: relax region if insufficient
    if (pool.length < input.count) {
      pool = unusedInRoomCategoryPool.filter(matchesDifficulty);
      if (pool.length > 0 && unusedInRoomCategoryPool.length > 0) exhaustedFallbackUsed = true;
    }

    // Stage 3: relax difficulty within selected categories
    if (pool.length < input.count) {
      pool = unusedInRoomCategoryPool;
      if (pool.length > 0) exhaustedFallbackUsed = true;
    }

    // Mix optional custom words cleanly if present
    if (customPool.length > 0) {
      const seenKeys = new Set(pool.map((w) => w.canonicalKey));
      const uniqueCustom = customPool.filter((cw) => !seenKeys.has(cw.canonicalKey));
      pool = [...uniqueCustom, ...pool];
    }

    // Stage 4: exhaustion safety fallback across ALL approved categories (still NEVER repeating in room!)
    if (pool.length < input.count && (input.settings.allowCategoryFallback || pool.length === 0)) {
      const allUnused = this.store.getApprovedEnabledWords().filter(isUnusedInRoom);
      const seen = new Set(pool.map((w) => w.wordId));
      const extra = allUnused.filter((w) => !seen.has(w.wordId));
      pool = [...pool, ...extra];
      if (extra.length > 0) exhaustedFallbackUsed = true;
    }

    // Final deduplication by canonicalKey before choosing
    const dedupMap = new Map<string, WordEntry>();
    for (const w of pool) {
      if (!dedupMap.has(w.canonicalKey)) {
        dedupMap.set(w.canonicalKey, w);
      }
    }
    const candidates = [...dedupMap.values()];
    if (candidates.length === 0) {
      return { choices: [], exhaustedFallbackUsed };
    }

    const recentPlayerWordIds = this.store.getRecentWordIdsForPlayers(
      input.playerIds,
      config.playerHistoryDurationHours,
    );
    const cooldownCutoffMs = Date.now() - Math.max(0, config.recentWordCooldownMinutes) * 60_000;

    // Tiered weighted priority buckets
    const tier1NeverUsed: WordEntry[] = [];
    const tier2CooledDown: WordEntry[] = [];
    const tier3OtherUnseenByPlayers: WordEntry[] = [];
    const tier4RecentlySeenByPlayers: WordEntry[] = [];

    for (const w of candidates) {
      const seenByPlayer = recentPlayerWordIds.has(w.wordId);
      const lastUsedMs = w.lastUsedAt ? Date.parse(w.lastUsedAt) : 0;
      const cooldownPassed = !w.lastUsedAt || lastUsedMs <= cooldownCutoffMs;

      if (!seenByPlayer && w.usageCount === 0) {
        tier1NeverUsed.push(w);
      } else if (!seenByPlayer && cooldownPassed) {
        tier2CooledDown.push(w);
      } else if (!seenByPlayer) {
        tier3OtherUnseenByPlayers.push(w);
      } else {
        tier4RecentlySeenByPlayers.push(w);
      }
    }

    const orderedTiers = [
      tier1NeverUsed,
      tier2CooledDown,
      tier3OtherUnseenByPlayers,
      tier4RecentlySeenByPlayers,
    ];

    const selected: WordEntry[] = [];
    const selectedKeys = new Set<string>();

    for (const tier of orderedTiers) {
      if (selected.length >= input.count) break;
      if (tier.length === 0) continue;

      const sorted = config.globalRotationEnabled
        ? [...tier].sort((a, b) => {
            if (a.usageCount !== b.usageCount) return a.usageCount - b.usageCount;
            const ta = a.lastUsedAt ? Date.parse(a.lastUsedAt) : 0;
            const tb = b.lastUsedAt ? Date.parse(b.lastUsedAt) : 0;
            return ta - tb;
          })
        : [...tier];

      const needed = input.count - selected.length;
      const windowSize = Math.min(sorted.length, Math.max(needed * 8, Math.ceil(sorted.length * 0.25)));
      const picked = fisherYatesSample(sorted.slice(0, windowSize), needed);

      for (const item of picked) {
        if (!selectedKeys.has(item.canonicalKey)) {
          selectedKeys.add(item.canonicalKey);
          selected.push(item);
        }
      }
    }

    return { choices: selected, exhaustedFallbackUsed };
  }

  markWordUsed(word: WordEntry, roomId: string, playerIds: string[]): void {
    if (word.source === 'custom') return;
    this.store.recordWordUsageAtomic(word.wordId, roomId, playerIds);
  }

  private collectFromCategories(categories: WordCategory[]): WordEntry[] {
    const out: WordEntry[] = [];
    for (const cat of categories) {
      out.push(...this.store.getCategoryWordsCached(cat));
    }
    return out;
  }
}

export const wordSelector = new WordSelector();
