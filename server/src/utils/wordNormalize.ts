const BLOCKED_TERMS = new Set([
  'fuck', 'shit', 'bitch', 'asshole', 'bastard', 'cunt', 'dick', 'pussy', 'whore',
  'slut', 'porn', 'xxx', 'rape', 'kill', 'suicide', 'terrorist', 'nazi', 'chutiya',
  'madarchod', 'behenchod', 'banchod', 'bhosdike', 'haramjada', 'khanki', 'magi', 'baal',
  'jouno', 'jounota', 'jounobritti', 'jounosonggam', 'hostomoithun', 'poshukamita',
  'condom', 'viagra', 'erotic', 'nude', 'nudity', 'hentai', 'milf', 'khalifa', 'kholipha',
  'leone', 'sins', 'bulu philm', 'blue film', 'eks eks', 'hotjakand', 'genocide', 'massacre',
]);

const BLOCKED_SUBSTRINGS = [
  'fuck', 'porn', 'xxx', 'suicide', 'jouno', 'songgam', 'moithun',
  'poshukam', 'prostit', 'masturbat', 'erotic', 'nude', 'condom', 'kholipha',
  'hotjakand', 'hatyakand',
];

const BENGALI_CHAR_RE = /[\u0980-\u09FF]/;
const VALID_BANGLISH_RE = /^[a-zA-Z0-9\s'&.-]{2,42}$/;
export const MAX_WORD_CHARACTERS = 15;

export function countWordCharacters(raw: string): number {
  return [...raw].filter((character) => /[\p{L}\p{N}]/u.test(character)).length;
}

export function normalizeText(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[!?,.;:()[\]{}"`~@#$%^*+=<>\\/|_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function stripSpacesAndHyphens(raw: string): string {
  return normalizeText(raw).replace(/[\s'-]/g, '');
}

/**
 * Phonetic + spelling fold for Banglish canonical deduplication.
 * Maps e.g. Fuchka / Phuchka / Puchka or Rosogolla / Roshogolla / Rasgulla closely.
 */
export function canonicalKey(raw: string): string {
  let s = stripSpacesAndHyphens(raw);
  s = s
    .replace(/ph/g, 'f')
    .replace(/bh/g, 'v')
    .replace(/sh/g, 's')
    .replace(/chh/g, 'c')
    .replace(/ch/g, 'c')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/ou/g, 'o')
    .replace(/au/g, 'o')
    .replace(/kh/g, 'k')
    .replace(/gh/g, 'g')
    .replace(/th/g, 't')
    .replace(/dh/g, 'd')
    .replace(/([a-z])\1+/g, '$1');
  return s;
}

export function isBanglishAscii(word: string): boolean {
  const trimmed = word.trim();
  if (!trimmed || BENGALI_CHAR_RE.test(trimmed)) return false;
  return VALID_BANGLISH_RE.test(trimmed);
}

export function isProfaneOrInvalid(word: string): boolean {
  if (!isBanglishAscii(word)) return true;
  const norm = normalizeText(word);
  if (!norm || norm.length < 2) return true;
  const compact = norm.replace(/\s+/g, '');
  if (BLOCKED_TERMS.has(compact) || BLOCKED_TERMS.has(norm)) return true;
  const tokens = norm.split(' ');
  for (const t of tokens) {
    if (BLOCKED_TERMS.has(t)) return true;
    if (BLOCKED_SUBSTRINGS.some((sub) => t.includes(sub))) return true;
  }
  return false;
}

export function buildAllAcceptedForms(canonicalWord: string, alternatives: string[]): string[] {
  const set = new Set<string>();
  const add = (val: string) => {
    const n = normalizeText(val);
    if (n) {
      set.add(n);
      set.add(n.replace(/[\s'-]/g, ''));
    }
  };
  add(canonicalWord);
  for (const alt of alternatives) add(alt);
  return [...set];
}

export function isGuessExactMatch(guess: string, canonicalWord: string, alternatives: string[]): boolean {
  const gNorm = normalizeText(guess);
  if (!gNorm) return false;
  const gCompact = gNorm.replace(/[\s'-]/g, '');
  const forms = buildAllAcceptedForms(canonicalWord, alternatives);
  return forms.includes(gNorm) || forms.includes(gCompact);
}

/**
 * Levenshtein distance capped for fast "close guess" feedback without revealing secret word.
 */
export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  const curr = new Array<number>(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        (prev[j] ?? 0) + 1,
        (curr[j - 1] ?? 0) + 1,
        (prev[j - 1] ?? 0) + cost,
      );
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j] ?? 0;
  }
  return prev[b.length] ?? 0;
}

export function isGuessClose(guess: string, canonicalWord: string, alternatives: string[]): boolean {
  const g = stripSpacesAndHyphens(guess);
  if (g.length < 3) return false;
  const targets = [canonicalWord, ...alternatives]
    .map(stripSpacesAndHyphens)
    .filter((target) => target.length >= 3);

  // Short words allow one wrong letter; longer words allow up to two.
  // Spaces and hyphens are formatting, so they do not affect the feedback.
  return targets.some((target) => {
    const distance = levenshteinDistance(g, target);
    return distance > 0 && distance <= (target.length >= 6 ? 2 : 1);
  });
}

export function maskSecretWord(word: string, revealedIndices: ReadonlySet<number>): {
  hint: string;
  wordLengthGroups: number[];
} {
  const chars = [...word.trim()];
  const maskedChars = chars.map((ch, idx) => {
    if (ch === ' ') return '   ';
    if (ch === '-' || ch === '&' || ch === "'" || ch === '+') return ch;
    return revealedIndices.has(idx) ? ch : '_';
  });
  const wordLengthGroups = word
    .trim()
    .split(/\s+/)
    .map((part) => part.replace(/[^a-zA-Z0-9]/g, '').length)
    .filter((len) => len > 0);
  return {
    hint: maskedChars.join(' ').replace(/\s{5,}/g, '   '),
    wordLengthGroups,
  };
}
