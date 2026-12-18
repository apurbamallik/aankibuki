import { beforeEach, describe, expect, it } from 'vitest';
import { createDefaultSettings } from '../src/game/GameManager.js';
import { DataStore } from '../src/repositories/dataStore.js';
import { WORD_CATEGORIES } from '../src/types.js';
import {
  isBanglishAscii,
  isGuessClose,
  isGuessExactMatch,
  isProfaneOrInvalid,
  maskSecretWord,
} from '../src/utils/wordNormalize.js';
import { transliterateBengaliToBanglish } from '../src/word-discovery/banglishTransliterator.js';
import { WordSelector } from '../src/word-engine/wordSelector.js';

describe('Word Database, Banglish Normalization & No-Repeat Word Engine', () => {
  let store: DataStore;
  let selector: WordSelector;

  beforeEach(async () => {
    store = new DataStore();
    await store.init({ skipMongo: true, skipDiskPersist: true });
    selector = new WordSelector(store);
  });

  it('seeds >= 6,000 unique approved Banglish words across all 25 categories', () => {
    const approved = store.getApprovedEnabledWords();
    expect(approved.length).toBeGreaterThanOrEqual(6000);

    for (const cat of WORD_CATEGORIES) {
      expect(store.getCategoryWordsCached(cat).length).toBeGreaterThan(20);
    }

    for (const entry of approved) {
      expect(isBanglishAscii(entry.canonicalWord)).toBe(true);
    }

    expect(isProfaneOrInvalid('nodir upor nouka')).toBe(false);
    expect(isProfaneOrInvalid('rupor nupur')).toBe(false);
    expect(isProfaneOrInvalid('chhader parapet')).toBe(false);
    expect(isProfaneOrInvalid('porn')).toBe(true);
    expect(isProfaneOrInvalid('rape')).toBe(true);
  });

  it('matches Banglish alternative spellings & detects close guesses without false positives', () => {
    expect(isGuessExactMatch('fuchka', 'Fuchka', ['Phuchka', 'Puchka'])).toBe(true);
    expect(isGuessExactMatch('  PHUCHKA! ', 'Fuchka', ['Phuchka', 'Puchka'])).toBe(true);
    expect(isGuessExactMatch('kacchi biryani', 'Kacchi Biryani', ['Kacchi Biriyani'])).toBe(true);
    expect(isGuessExactMatch('kacchibiriyani', 'Kacchi Biryani', ['Kacchi Biriyani'])).toBe(true);
    expect(isGuessExactMatch('rosogolla', 'Fuchka', ['Phuchka'])).toBe(false);

    expect(isGuessClose('fuchkaa', 'Fuchka', ['Phuchka'])).toBe(true);
    expect(isGuessClose('howrah', 'Howrah Bridge', [])).toBe(false);

    const masked = maskSecretWord('Howrah Bridge', new Set([0, 7]));
    expect(masked.hint).toBe('H _ _ _ _ _   B _ _ _ _ _');
    expect(masked.wordLengthGroups).toEqual([6, 6]);
  });

  it('prevents duplicate canonical spellings and deduplicates safely', () => {
    const dup = store.addWordCandidate({
      word: 'Phuchka',
      category: 'Bengali Food',
      difficulty: 'easy',
      approved: true,
    });
    expect(dup.valid).toBe(false);
    expect(dup.reason?.toLowerCase()).toContain('duplicate');

    const { removedCount } = store.deduplicateWords();
    expect(removedCount).toBe(0);
  });

  it('strictly prevents any word repetition within a single room game', () => {
    const settings = createDefaultSettings({
      categories: ['Bengali Food'],
      difficulty: 'mixed',
      wordChoices: 3,
    });
    const usedIds = new Set<string>();
    const usedKeys = new Set<string>();

    for (let turn = 0; turn < 90; turn++) {
      const { choices } = selector.selectWordChoices({
        roomId: 'room-test-no-repeat',
        count: 3,
        settings,
        usedWordIds: usedIds,
        usedCanonicalKeys: usedKeys,
        playerIds: ['p1', 'p2'],
      });
      expect(choices.length).toBe(3);
      const picked = choices[0]!;
      expect(usedIds.has(picked.wordId)).toBe(false);
      expect(usedKeys.has(picked.canonicalKey)).toBe(false);

      usedIds.add(picked.wordId);
      usedKeys.add(picked.canonicalKey);
      selector.markWordUsed(picked, 'room-test-no-repeat', ['p1', 'p2']);
    }

    expect(usedIds.size).toBe(90);
  });

  it('expands safely on category exhaustion and NEVER repeats inside the same room', () => {
    // Transportation has ~50 words; play 80 turns starting strictly from Transportation!
    const settings = createDefaultSettings({
      categories: ['Transportation'],
      difficulty: 'easy',
      allowCategoryFallback: true,
    });
    const usedIds = new Set<string>();
    const usedKeys = new Set<string>();
    let sawFallback = false;

    for (let turn = 0; turn < 80; turn++) {
      const { choices, exhaustedFallbackUsed } = selector.selectWordChoices({
        roomId: 'room-exhaustion',
        count: 2,
        settings,
        usedWordIds: usedIds,
        usedCanonicalKeys: usedKeys,
        playerIds: ['p1', 'p2'],
      });
      if (exhaustedFallbackUsed) sawFallback = true;
      expect(choices.length).toBeGreaterThan(0);
      const picked = choices[0]!;
      expect(usedKeys.has(picked.canonicalKey)).toBe(false);
      usedIds.add(picked.wordId);
      usedKeys.add(picked.canonicalKey);
    }

    expect(sawFallback).toBe(true);
    expect(usedIds.size).toBe(80);
  });

  it('deprioritizes globally used and player-recent words across separate games', () => {
    const settings = createDefaultSettings({
      categories: ['Transportation'],
      difficulty: 'mixed',
      allowCategoryFallback: false,
    });

    const catWords = store.getCategoryWordsCached('Transportation');
    expect(catWords.length).toBeGreaterThanOrEqual(45);

    // Mark all but 4 words in Transportation as used once by p1
    const keepUnseen = new Set(catWords.slice(0, 4).map((w) => w.wordId));
    for (const w of catWords) {
      if (!keepUnseen.has(w.wordId)) {
        store.recordWordUsageAtomic(w.wordId, 'older-room', ['p1']);
      }
    }

    const { choices } = selector.selectWordChoices({
      roomId: 'fresh-room',
      count: 3,
      settings,
      usedWordIds: new Set(),
      usedCanonicalKeys: new Set(),
      playerIds: ['p1'],
    });

    expect(choices.length).toBe(3);
    for (const c of choices) {
      expect(keepUnseen.has(c.wordId)).toBe(true);
    }
  });

  it('transliterates Bengali script candidates cleanly into Banglish Roman text', () => {
    const ilish = transliterateBengaliToBanglish('ইলিশ');
    const roso = transliterateBengaliToBanglish('রসগোল্লা');
    expect(isBanglishAscii(ilish)).toBe(true);
    expect(isBanglishAscii(roso)).toBe(true);
    expect(ilish.toLowerCase()).toContain('ilish');
  });
});
