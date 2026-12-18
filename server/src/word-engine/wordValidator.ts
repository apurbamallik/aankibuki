import { v4 as uuidv4 } from 'uuid';
import {
  Difficulty,
  Region,
  WORD_CATEGORIES,
  WordCategory,
  WordEntry,
  WordSource,
} from '../types.js';
import {
  canonicalKey,
  countWordCharacters,
  isBanglishAscii,
  isProfaneOrInvalid,
  MAX_WORD_CHARACTERS,
  normalizeText,
} from '../utils/wordNormalize.js';

export interface CandidateWordInput {
  word: string;
  alternatives?: string[];
  category?: WordCategory;
  difficulty?: Difficulty;
  region?: Region;
  source?: WordSource;
  confidence?: number;
  approved?: boolean;
}

export interface ValidationResult {
  valid: boolean;
  reason?: string;
  entry?: WordEntry;
}

const EASY_KEYWORDS = ['fuchka', 'doi', 'tea', 'cha', 'taxi', 'tram', 'bus', 'fish', 'bagh', 'pujo', 'puja', 'cat', 'dog', 'luchi', 'biryani'];
const HARD_KEYWORDS = ['tarapith', 'chandannagar', 'madhusudan', 'bibhutibhushan', 'satyajit', 'bhatiali', 'koshakushi', 'nandan'];

export function inferDifficulty(word: string, explicit?: Difficulty): Difficulty {
  if (countWordCharacters(word) > MAX_WORD_CHARACTERS) return 'hard';
  if (explicit) return explicit;
  const n = normalizeText(word);
  if (EASY_KEYWORDS.some((k) => n.includes(k)) || (n.length <= 7 && !n.includes(' '))) {
    return 'easy';
  }
  if (HARD_KEYWORDS.some((k) => n.includes(k)) || n.split(' ').length >= 3) {
    return 'hard';
  }
  return 'medium';
}

export function inferCategory(word: string, explicit?: WordCategory): WordCategory {
  if (explicit && WORD_CATEGORIES.includes(explicit)) return explicit;
  const n = normalizeText(word);
  if (/(biryani|ilish|doi|sandesh|pitha|curry|bhorta|fuchka|muri|cha|roshogolla|dal|jhol|fry)/.test(n)) {
    return 'Bengali Food';
  }
  if (/(puja|pujo|eid|boishakh|mahalaya|nabanna|jatra|rath|dipabali|dol)/.test(n)) {
    return 'Bengali Festivals';
  }
  if (/(kolkata|howrah|park street|tram|metro|college street|victoria|kalighat)/.test(n)) {
    return 'Kolkata Special';
  }
  if (/(river|nadi|gach|phul|pahar|forest|rain|brishti|moon|chand|sundarban)/.test(n)) {
    return 'Nature';
  }
  if (/(pakhi|bird|owl|parrot|kingfisher|crow|sparrow|eagle|peacock)/.test(n)) {
    return 'Birds';
  }
  if (/(tiger|bagh|fish|maach|horin|elephant|snake|saap|cat|biral|dog|kukur)/.test(n)) {
    return 'Animals';
  }
  if (/(train|bus|boat|nouka|rickshaw|toto|launch|ship|bicycle|bike)/.test(n)) {
    return 'Transportation';
  }
  if (/(tagore|nazrul|bose|vidyasagar|vivid|swami|ramakrishna|mujib)/.test(n)) {
    return 'Historical Personalities';
  }
  return 'Bengali Culture';
}

/**
 * Expand common Romanized Bengali phonetic alternatives automatically
 * (e.g., Phuchka <-> Fuchka, Shorshe <-> Sorshe, Bhaat <-> Bhat).
 */
export function expandAlternatives(canonical: string, given: readonly string[] = []): string[] {
  const out = new Set<string>();
  const cleanCanonical = canonical.trim();
  const cNorm = normalizeText(cleanCanonical);

  for (const alt of given) {
    const t = alt.trim();
    if (t && isBanglishAscii(t) && normalizeText(t) !== cNorm) {
      out.add(t);
    }
  }

  // Generate helpful auto-variants only when unambiguous & short
  const swaps: Array<[RegExp, string]> = [
    [/\bph/gi, 'f'],
    [/\bf/gi, 'ph'],
    [/\bsh/gi, 's'],
    [/oo/gi, 'u'],
    [/ee/gi, 'i'],
    [/bh/gi, 'v'],
  ];
  for (const [re, rep] of swaps) {
    const swapped = cleanCanonical.replace(re, rep).trim();
    if (swapped && normalizeText(swapped) !== cNorm && isBanglishAscii(swapped)) {
      out.add(swapped);
    }
  }

  return [...out].slice(0, 8);
}

export function validateAndBuildWord(
  input: CandidateWordInput,
  existingKeys: Set<string>,
  nowIso = new Date().toISOString(),
): ValidationResult {
  const trimmed = input.word.trim().replace(/\s+/g, ' ');
  const characterCount = countWordCharacters(trimmed);
  if (!trimmed || characterCount < 2 || trimmed.length > 42) {
    return { valid: false, reason: 'Word length must be between 2 and 42 characters' };
  }
  if (!isBanglishAscii(trimmed)) {
    return { valid: false, reason: 'Default words must be Romanized Banglish ASCII text' };
  }
  if (isProfaneOrInvalid(trimmed)) {
    return { valid: false, reason: 'Word contains blocked or invalid terms' };
  }
  // Reject junk purely numeric strings or spam patterns
  if (/^\d+$/.test(trimmed) || /(http|www|\.com)/i.test(trimmed)) {
    return { valid: false, reason: 'Non-drawable URL or pure number rejected' };
  }

  const key = canonicalKey(trimmed);
  if (!key || key.length < 2) {
    return { valid: false, reason: 'Canonical key empty' };
  }
  if (existingKeys.has(key)) {
    return { valid: false, reason: `Duplicate canonical key "${key}"` };
  }

  const alts = expandAlternatives(trimmed, input.alternatives ?? []);
  const confidence = input.confidence ?? 0.95;
  const approved = input.approved ?? confidence >= 0.8;

  const entry: WordEntry = {
    wordId: uuidv4(),
    canonicalWord: trimmed,
    canonicalKey: key,
    alternatives: alts,
    category: inferCategory(trimmed, input.category),
    difficulty: inferDifficulty(trimmed, input.difficulty),
    region: input.region ?? 'Both',
    source: input.source ?? 'curated',
    approvalStatus: approved ? 'approved' : 'pending',
    enabled: approved,
    confidence,
    usageCount: 0,
    lastUsedAt: null,
    createdAt: nowIso,
  };

  existingKeys.add(key);
  return { valid: true, entry };
}
