/**
 * Deterministic Bengali script (\u0980-\u09FF) -> Romanized Banglish transliterator.
 * Used when normalizing public Bengali Wikipedia / Wikidata titles into Banglish candidates.
 */

const INDEPENDENT_VOWELS: Record<string, string> = {
  অ: 'o',
  আ: 'a',
  ই: 'i',
  ঈ: 'i',
  উ: 'u',
  ঊ: 'u',
  ঋ: 'ri',
  এ: 'e',
  ঐ: 'oi',
  ও: 'o',
  ঔ: 'ou',
};

const DEPENDENT_VOWELS: Record<string, string> = {
  'া': 'a',
  'ি': 'i',
  'ী': 'i',
  'ু': 'u',
  'ূ': 'u',
  'ৃ': 'ri',
  'ে': 'e',
  'ৈ': 'oi',
  'ো': 'o',
  'ৌ': 'ou',
};

const CONSONANTS: Record<string, string> = {
  ক: 'k',
  খ: 'kh',
  গ: 'g',
  ঘ: 'gh',
  ঙ: 'ng',
  চ: 'ch',
  ছ: 'chh',
  জ: 'j',
  ঝ: 'jh',
  ঞ: 'n',
  ট: 't',
  ঠ: 'th',
  ড: 'd',
  ঢ: 'dh',
  ণ: 'n',
  ত: 't',
  থ: 'th',
  দ: 'd',
  ধ: 'dh',
  ন: 'n',
  প: 'p',
  ফ: 'ph',
  ব: 'b',
  ভ: 'bh',
  ম: 'm',
  য: 'j',
  র: 'r',
  ল: 'l',
  শ: 'sh',
  ষ: 'sh',
  স: 's',
  হ: 'h',
  ড়: 'r',
  ঢ়: 'rh',
  য়: 'y',
  ড়: 'r',
  য়: 'y',
  ৎ: 't',
  'ং': 'ng',
  'ঃ': 'h',
  'ঁ': 'n',
};

const HASANTA = '্';
const NUKTA = '়';

export function containsBengaliScript(text: string): boolean {
  return /[\u0980-\u09FF]/.test(text);
}

export function transliterateBengaliToBanglish(input: string): string {
  const chars = Array.from(input.trim());
  const out: string[] = [];

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i] ?? '';
    const next = chars[i + 1] ?? '';

    if (ch === HASANTA || ch === NUKTA) {
      continue;
    }

    if (ch in INDEPENDENT_VOWELS) {
      out.push(INDEPENDENT_VOWELS[ch] ?? '');
      continue;
    }

    if (ch in DEPENDENT_VOWELS) {
      out.push(DEPENDENT_VOWELS[ch] ?? '');
      continue;
    }

    if (ch in CONSONANTS) {
      // Handle nukta composites (ড+়, ঢ+়, য+়)
      const combined = next === NUKTA ? ch + next : ch;
      const rom = CONSONANTS[combined] ?? CONSONANTS[ch] ?? '';
      if (next === NUKTA) i++;
      out.push(rom);

      const after = chars[i + 1] ?? '';
      const afterTwo = chars[i + 2] ?? '';
      const isSpecialSign = ch === 'ং' || ch === 'ঃ' || ch === 'ঁ' || ch === 'ৎ';
      const hasExplicitVowel = after in DEPENDENT_VOWELS;
      const hasHasanta = after === HASANTA;
      const isEndOfWord =
        !after || /\s|[-,.;:!?()[\]{}]/.test(after);

      // Inherent vowel 'o'/'a' insertion when consonant is followed by another consonant mid-word
      if (!isSpecialSign && !hasExplicitVowel && !hasHasanta && !isEndOfWord && afterTwo !== '') {
        if (after in CONSONANTS) {
          out.push('o');
        }
      } else if (!isSpecialSign && !hasExplicitVowel && !hasHasanta && !isEndOfWord && after in CONSONANTS) {
        out.push('a');
      }
      continue;
    }

    if (/[a-zA-Z0-9\s'-]/.test(ch)) {
      out.push(ch);
    } else if (/[,/()]/.test(ch)) {
      out.push(' ');
    }
  }

  return out
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .map((w) => (w.length > 0 ? (w[0]?.toUpperCase() ?? '') + w.slice(1) : ''))
    .join(' ');
}
