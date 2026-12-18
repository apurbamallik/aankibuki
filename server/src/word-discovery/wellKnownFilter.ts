import type { WordCategory } from '../types.js';
import { isBanglishAscii, isProfaneOrInvalid } from '../utils/wordNormalize.js';
import { inferCategory } from '../word-engine/wordValidator.js';

const OBSCURE_OR_NONDRAWABLE_RE =
  /\b(vs|v\/s|list of|history of|culture of|cinema of|category|template|portal|disambiguation|constituency|election|assembly|sabha|cemetery|cantonment|municipal|upazila|tehsil|taluka|district|division|ministry|committee|commission|department|regiment|battalion|brigade|ins|admission|decision|result|stock|price|highlight|episode|season|match|news|live|weather|horoscope|rashifal|calendar|wikipedia|uikipidiya|wiki)\b/i;

const PREPOSITION_PHRASE_RE = /\b(of|at|from|for|by|under|near|into)\b/i;

const DISQUALIFYING_DESCRIPTION_RE =
  /\b(politician|member of parliament|chief minister|prime minister|political party|militant|terrorist|pornographic|adult film|glamour model|erotic|massacre|genocide|assassination|murderer|criminal|military base|naval station|census town|community development block|electoral constituency|assembly constituency|municipality in|village in|tehsil|union council|football match|cricket match|season|episode)\b/i;

const DRAWABLE_TOPIC_RE =
  /\b(dish|food|sweet|dessert|confection|snack|beverage|drink|cuisine|curry|pastry|bread|rice|tea|fish|bird|animal|mammal|flower|plant|tree|fruit|vegetable|spice|river|lake|hill|mountain|bridge|temple|palace|monument|memorial|landmark|fort|island|forest|city|capital|market|bazaar|festival|holiday|celebration|dance|music|instrument|drum|garment|clothing|sari|saree|dress|boat|vehicle|film|movie|novel|poem|character|deity|goddess|god|mythology|sport|game|toy|tool|utensil|pottery|art|painting|tradition|poet|filmmaker|actor|singer)\b/i;

const BENGALI_RELEVANCE_RE =
  /\b(bengal|bengali|bangla|bangladeshi|west bengal|kolkata|calcutta|dhaka|shantiniketan|sundarban|padma|hooghly|durga|rabindranath|nazrul|satyajit)\b/i;

const NON_BENGALI_REGION_RE =
  /\b(maharashtra|marathi|gujarat|gujarati|punjab|punjabi|rajasthan|rajasthani|kerala|tamil|telugu|kannada|assam|assamese|odisha|odia|indian state|union territory|maldives|outside bengal)\b/i;

const WIKI_USER_AGENT = 'AankibukiWordDiscoveryBot/1.0 (https://github.com/aankibuki)';

export interface WellKnownCheckResult {
  wellKnown: boolean;
  canonicalTitle: string;
  confidence: number;
  category?: WordCategory;
  reason?: string;
}

export function isWellKnownCandidateShape(raw: string): { ok: boolean; reason?: string } {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (!trimmed || trimmed.length < 3 || trimmed.length > 26) {
    return { ok: false, reason: 'length_out_of_range' };
  }
  if (!isBanglishAscii(trimmed) || isProfaneOrInvalid(trimmed)) {
    return { ok: false, reason: 'invalid_or_blocked' };
  }
  if (/\d/.test(trimmed) || /['’]s\b/i.test(trimmed)) {
    return { ok: false, reason: 'digits_or_possessive' };
  }
  const words = trimmed.split(' ');
  if (words.length > 3) {
    return { ok: false, reason: 'too_many_words' };
  }
  if (OBSCURE_OR_NONDRAWABLE_RE.test(trimmed)) {
    return { ok: false, reason: 'obscure_or_nondrawable_keyword' };
  }
  if (PREPOSITION_PHRASE_RE.test(trimmed)) {
    return { ok: false, reason: 'prepositional_phrase' };
  }
  // Reject garbled unpronounceable consonant clusters from bad auto-transliteration
  if (/[bcdfghjklmnpqrstvwxyz]{5,}/i.test(trimmed)) {
    return { ok: false, reason: 'garbled_spelling' };
  }
  return { ok: true };
}

export async function verifyCandidateIsWellKnown(
  candidateWord: string,
  fetchFn: typeof fetch = fetch,
  fallbackCategory?: WordCategory,
): Promise<WellKnownCheckResult> {
  const shape = isWellKnownCandidateShape(candidateWord);
  if (!shape.ok) {
    return {
      wellKnown: false,
      canonicalTitle: candidateWord,
      confidence: 0,
      reason: shape.reason,
    };
  }

  const normalizedTitle = candidateWord.trim().replace(/\s+/g, '_');

  try {
    // 1. Check Wikipedia REST Summary (type, description, extract)
    const sumUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(normalizedTitle)}`;
    const sumRes = await fetchFn(sumUrl, {
      headers: { 'User-Agent': WIKI_USER_AGENT },
      signal: AbortSignal.timeout(4500),
    });
    if (!sumRes.ok) {
      return {
        wellKnown: false,
        canonicalTitle: candidateWord,
        confidence: 0.2,
        reason: `wiki_summary_${sumRes.status}`,
      };
    }

    const summary = (await sumRes.json()) as {
      type?: string;
      title?: string;
      description?: string;
      extract?: string;
    };

    if (summary.type !== 'standard') {
      return {
        wellKnown: false,
        canonicalTitle: candidateWord,
        confidence: 0.2,
        reason: 'disambiguation_or_nonstandard',
      };
    }

    const cleanTitle = (summary.title ?? candidateWord).replace(/\s*\([^)]*\)\s*/g, '').trim();
    const titleShape = isWellKnownCandidateShape(cleanTitle);
    if (!titleShape.ok) {
      return {
        wellKnown: false,
        canonicalTitle: cleanTitle,
        confidence: 0.2,
        reason: titleShape.reason,
      };
    }

    const descAndExtract = `${summary.description ?? ''} ${summary.extract ?? ''}`;
    if (DISQUALIFYING_DESCRIPTION_RE.test(descAndExtract)) {
      return {
        wellKnown: false,
        canonicalTitle: cleanTitle,
        confidence: 0.1,
        reason: 'non_playable_bio_or_unsafe_topic',
      };
    }

    if (!DRAWABLE_TOPIC_RE.test(descAndExtract)) {
      return {
        wellKnown: false,
        canonicalTitle: cleanTitle,
        confidence: 0.4,
        reason: 'not_clearly_drawable_or_cultural',
      };
    }

    const descAndLead = `${cleanTitle} ${summary.description ?? ''} ${(summary.extract ?? '').slice(0, 260)}`;
    if (!BENGALI_RELEVANCE_RE.test(descAndLead)) {
      return {
        wellKnown: false,
        canonicalTitle: cleanTitle,
        confidence: 0.45,
        reason: 'not_specifically_bengali_known',
      };
    }

    if (
      NON_BENGALI_REGION_RE.test(descAndLead) &&
      !BENGALI_RELEVANCE_RE.test(`${cleanTitle} ${summary.description ?? ''}`)
    ) {
      return {
        wellKnown: false,
        canonicalTitle: cleanTitle,
        confidence: 0.35,
        reason: 'non_bengali_regional_topic',
      };
    }

    // 2. Single-call real popularity check via Wikipedia 60-day pageviews + language sitelinks
    let recentViews = 0;
    let langCount = 0;
    try {
      const popUrl = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(cleanTitle)}&prop=langlinks|pageviews&lllimit=50&redirects=1&format=json`;
      const popRes = await fetchFn(popUrl, {
        headers: { 'User-Agent': WIKI_USER_AGENT },
        signal: AbortSignal.timeout(4500),
      });
      if (popRes.ok) {
        const popJson = (await popRes.json()) as {
          query?: {
            pages?: Record<
              string,
              { langlinks?: unknown[]; pageviews?: Record<string, number | null> }
            >;
          };
        };
        const firstPage = popJson.query?.pages ? Object.values(popJson.query.pages)[0] : undefined;
        langCount = firstPage?.langlinks?.length ?? 0;
        recentViews = Object.values(firstPage?.pageviews ?? {}).reduce<number>(
          (sum, val) => sum + (typeof val === 'number' ? val : 0),
          0,
        );
      }
    } catch {
      // treat network issue conservatively as unverified
    }

    const isPopularEnough = recentViews >= 5000 || langCount >= 6;
    if (!isPopularEnough) {
      return {
        wellKnown: false,
        canonicalTitle: cleanTitle,
        confidence: 0.55,
        reason: `low_popularity(views=${recentViews},langs=${langCount})`,
      };
    }

    return {
      wellKnown: true,
      canonicalTitle: cleanTitle,
      confidence: 0.97,
      category: inferCategory(`${cleanTitle} ${summary.description ?? ''}`, fallbackCategory),
    };
  } catch (err) {
    return {
      wellKnown: false,
      canonicalTitle: candidateWord,
      confidence: 0,
      reason: err instanceof Error ? err.message : 'verification_error',
    };
  }
}
