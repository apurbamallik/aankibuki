import { v4 as uuidv4 } from 'uuid';
import { DataStore, dataStore as defaultStore } from '../repositories/dataStore.js';
import { RoomSettings, WordCategory, WordEntry } from '../types.js';
import { canonicalKey, countWordCharacters, isProfaneOrInvalid, MAX_WORD_CHARACTERS } from '../utils/wordNormalize.js';
import { expandAlternatives, inferDifficulty } from './wordValidator.js';

export interface WordSelectionInput {
  roomId: string;
  count: number;
  settings: RoomSettings;
  usedWordIds: ReadonlySet<string>;
  usedCanonicalKeys: ReadonlySet<string>;
  playerIds: string[];
  offeredWordIds?: ReadonlySet<string>;
  allowRareLongWord?: boolean;
}

const RARE_LONG_WORD_CHANCE = 0.08;

function maybeOfferRareLongWord(
  choices: WordEntry[],
  longWords: WordEntry[],
  allowed: boolean,
): WordEntry[] {
  if (!allowed || choices.length === 0 || longWords.length === 0 || Math.random() >= RARE_LONG_WORD_CHANCE) {
    return choices;
  }
  const longWord = fisherYatesSample(longWords, 1)[0];
  if (!longWord) return choices;
  const output = [...choices];
  output[Math.floor(Math.random() * output.length)] = longWord;
  return output;
}

function mixedHardQuota(count: number): number {
  if (count <= 0) return 0;
  if (count === 1) return Math.random() < 0.25 ? 1 : 0;
  return Math.max(1, Math.floor(count * 0.25));
}

function sampleMixedDifficultyWords(pool: WordEntry[], count: number): WordEntry[] {
  const hard = fisherYatesSample(pool.filter((word) => word.difficulty === 'hard'), mixedHardQuota(count));
  const medium = fisherYatesSample(pool.filter((word) => word.difficulty === 'medium'), count - hard.length);
  const selected = [...hard, ...medium];
  if (selected.length < count) {
    const used = new Set(selected.map((word) => word.canonicalKey));
    selected.push(...fisherYatesSample(
      pool.filter((word) => !used.has(word.canonicalKey)),
      count - selected.length,
    ));
  }
  return fisherYatesSample(selected, selected.length);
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
    if (
      !trimmed ||
      isProfaneOrInvalid(trimmed) ||
      store.isTermBanned(trimmed)
    ) continue;
    const key = canonicalKey(trimmed);
    if (!key || seen.has(key)) continue;
    seen.add(key);

    out.push({
      wordId: `custom:${key}:${uuidv4().slice(0, 8)}`,
      canonicalWord: trimmed,
      canonicalKey: key,
      alternatives: expandAlternatives(trimmed),
      category: 'Bengali Culture',
      difficulty: inferDifficulty(trimmed),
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

    const baseCategoryPool: WordEntry[] =
      input.settings.categories.length > 0
        ? this.collectFromCategories(input.settings.categories)
        : this.store.getApprovedEnabledWords();

    const isLongWord = (word: WordEntry): boolean => countWordCharacters(word.canonicalWord) > MAX_WORD_CHARACTERS;
    const matchesRegion = (word: WordEntry): boolean => {
      if (input.settings.region === 'Both') return true;
      return word.region === 'Both' || word.region === input.settings.region;
    };
    const effectiveDifficulty = (word: WordEntry): 'easy' | 'medium' | 'hard' =>
      isLongWord(word) ? 'hard' : word.difficulty;
    const matchesDifficulty = (word: WordEntry): boolean =>
      input.settings.difficulty === 'mixed'
        ? effectiveDifficulty(word) === 'medium' || effectiveDifficulty(word) === 'hard'
        : effectiveDifficulty(word) === input.settings.difficulty;
    const isNormalPoolWord = (word: WordEntry): boolean =>
      isLongWord(word) ? input.settings.difficulty === 'hard' : matchesDifficulty(word);
    const longWordPool = [...customPool, ...baseCategoryPool]
      .filter((word) => isLongWord(word) && isUnusedInRoom(word) && matchesRegion(word))
      .filter((word, index, all) => all.findIndex((other) => other.canonicalKey === word.canonicalKey) === index);

    if (input.settings.useCustomWordsOnly && input.settings.customWords.length > 0) {
      const normalCustom = customPool.filter(
        isNormalPoolWord,
      );
      const choices = input.settings.difficulty === 'mixed'
        ? sampleMixedDifficultyWords(normalCustom, input.count)
        : fisherYatesSample(normalCustom, input.count);
      return {
        choices: maybeOfferRareLongWord(
          choices,
          longWordPool,
          input.settings.difficulty === 'mixed' && Boolean(input.allowRareLongWord),
        ),
        exhaustedFallbackUsed: false,
      };
    }

    // Always exclude words already used inside this room
    const unusedInRoomCategoryPool = baseCategoryPool.filter(
      (word) => isNormalPoolWord(word) && isUnusedInRoom(word),
    );

    // Stage 1: strict categories + difficulty + region
    let pool = unusedInRoomCategoryPool.filter((w) => matchesRegion(w) && matchesDifficulty(w));
    let exhaustedFallbackUsed = false;

    // Stage 2: relax region if insufficient
    if (pool.length < input.count) {
      pool = unusedInRoomCategoryPool.filter(matchesDifficulty);
      if (pool.length > 0 && unusedInRoomCategoryPool.length > 0) exhaustedFallbackUsed = true;
    }

    // Stage 3: keep the chosen difficulty pool when categories are exhausted.
    if (pool.length < input.count) {
      pool = unusedInRoomCategoryPool.filter(matchesDifficulty);
      if (pool.length > 0) exhaustedFallbackUsed = true;
    }

    // Mix optional custom words cleanly if present
    if (customPool.length > 0) {
      const seenKeys = new Set(pool.map((w) => w.canonicalKey));
      const uniqueCustom = customPool.filter(
        (word) =>
          isNormalPoolWord(word) &&
          !seenKeys.has(word.canonicalKey),
      );
      pool = [...uniqueCustom, ...pool];
    }

    // Stage 4: exhaustion safety fallback across ALL approved categories (still NEVER repeating in room!)
    if (pool.length < input.count && (input.settings.allowCategoryFallback || pool.length === 0)) {
      const allUnused = this.store.getApprovedEnabledWords().filter(
        (word) => isNormalPoolWord(word) && isUnusedInRoom(word),
      );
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
    const recentGlobalWordIds = this.store.getRecentGlobalWordIds(300);
    const cooldownCutoffMs = Date.now() - Math.max(0, config.recentWordCooldownMinutes) * 60_000;

    // Tiered weighted priority buckets
    const tier1NeverUsed: WordEntry[] = [];
    const tier2CooledDown: WordEntry[] = [];
    const tier3OtherUnseenByPlayers: WordEntry[] = [];
    const tier4RecentlySeenByPlayers: WordEntry[] = [];
    const tier5RecentlyOfferedInRoom: WordEntry[] = [];

    for (const w of candidates) {
      const seenByPlayer = recentPlayerWordIds.has(w.wordId);
      const lastUsedMs = w.lastUsedAt ? Date.parse(w.lastUsedAt) : 0;
      const cooldownPassed = !w.lastUsedAt || lastUsedMs <= cooldownCutoffMs;

      if (input.offeredWordIds?.has(w.wordId)) {
        tier5RecentlyOfferedInRoom.push(w);
      } else if (!seenByPlayer && w.usageCount === 0 && !recentGlobalWordIds.has(w.wordId)) {
        tier1NeverUsed.push(w);
      } else if (!seenByPlayer && cooldownPassed && !recentGlobalWordIds.has(w.wordId)) {
        tier2CooledDown.push(w);
      } else if (!seenByPlayer && !recentGlobalWordIds.has(w.wordId)) {
        tier3OtherUnseenByPlayers.push(w);
      } else if (!recentGlobalWordIds.has(w.wordId)) {
        tier4RecentlySeenByPlayers.push(w);
      } else {
        tier5RecentlyOfferedInRoom.push(w);
      }
    }

    const orderedTiers = [
      tier1NeverUsed,
      tier2CooledDown,
      tier3OtherUnseenByPlayers,
      tier4RecentlySeenByPlayers,
      tier5RecentlyOfferedInRoom,
    ];

    const takeFromTiers = (tiers: WordEntry[][], count: number, excludedKeys = new Set<string>()): WordEntry[] => {
      const selection: WordEntry[] = [];
      for (const tier of tiers) {
        if (selection.length >= count) break;
        const available = tier.filter((word) => !excludedKeys.has(word.canonicalKey));
        if (available.length === 0) continue;
        const sorted = config.globalRotationEnabled
          ? [...available].sort((a, b) => {
              if (a.usageCount !== b.usageCount) return a.usageCount - b.usageCount;
              const ta = a.lastUsedAt ? Date.parse(a.lastUsedAt) : 0;
              const tb = b.lastUsedAt ? Date.parse(b.lastUsedAt) : 0;
              return ta - tb;
            })
          : [...available];

        const needed = count - selection.length;
        const windowSize = Math.min(sorted.length, Math.max(needed * 8, Math.ceil(sorted.length * 0.25)));
        const picked = fisherYatesSample(sorted.slice(0, windowSize), needed);

        for (const item of picked) {
          if (!excludedKeys.has(item.canonicalKey) && !selection.some((word) => word.canonicalKey === item.canonicalKey)) {
            selection.push(item);
          }
        }
      }
      return selection;
    };

    let selected: WordEntry[];
    if (input.settings.difficulty === 'mixed') {
      const hardCount = mixedHardQuota(input.count);
      const mediumCount = input.count - hardCount;
      const hardTiers = orderedTiers.map((tier) => tier.filter((word) => effectiveDifficulty(word) === 'hard'));
      const mediumTiers = orderedTiers.map((tier) => tier.filter((word) => effectiveDifficulty(word) === 'medium'));
      const hardChoices = takeFromTiers(hardTiers, hardCount);
      const mediumChoices = takeFromTiers(
        mediumTiers,
        mediumCount,
        new Set(hardChoices.map((word) => word.canonicalKey)),
      );
      selected = [...hardChoices, ...mediumChoices];
      if (selected.length < input.count) {
        const selectedKeys = new Set(selected.map((word) => word.canonicalKey));
        const remaining = hardChoices.length < hardCount ? mediumTiers : hardTiers;
        selected.push(...takeFromTiers(remaining, input.count - selected.length, selectedKeys));
      }
      selected = fisherYatesSample(selected, selected.length);
    } else {
      selected = takeFromTiers(orderedTiers, input.count);
    }

    return {
      choices: maybeOfferRareLongWord(
        selected,
        longWordPool,
        input.settings.difficulty === 'mixed' && Boolean(input.allowRareLongWord),
      ),
      exhaustedFallbackUsed,
    };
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
