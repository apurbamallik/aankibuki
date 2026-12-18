import { v4 as uuidv4 } from 'uuid';
import { env } from '../config/env.js';
import { DataStore, dataStore as defaultStore } from '../repositories/dataStore.js';
import { DiscoveryRunLog, Region, WordCategory, WordSource } from '../types.js';
import { canonicalKey } from '../utils/wordNormalize.js';
import { inferDifficulty } from '../word-engine/wordValidator.js';
import {
  isWellKnownCandidateShape,
  verifyCandidateIsWellKnown,
} from './wellKnownFilter.js';

interface DiscoveredCandidate {
  word: string;
  source: WordSource;
  category?: WordCategory;
  region?: Region;
}

const WIKI_EN_BENGALI_CATEGORIES: Array<{ cmtitle: string; category: WordCategory; region: Region }> = [
  { cmtitle: 'Category:Bengali_cuisine', category: 'Bengali Food', region: 'Both' },
  { cmtitle: 'Category:Sweets_of_Bengal', category: 'Bengali Food', region: 'Both' },
  { cmtitle: 'Category:Bangladeshi_cuisine', category: 'Bengali Food', region: 'Bangladesh' },
  { cmtitle: 'Category:Festivals_of_West_Bengal', category: 'Bengali Festivals', region: 'West Bengal' },
  { cmtitle: 'Category:Festivals_in_Bangladesh', category: 'Bengali Festivals', region: 'Bangladesh' },
  { cmtitle: 'Category:Visitor_attractions_in_Kolkata', category: 'Kolkata Special', region: 'West Bengal' },
  { cmtitle: 'Category:Visitor_attractions_in_Dhaka', category: 'Famous Places', region: 'Bangladesh' },
  { cmtitle: 'Category:Bengali_cinema', category: 'Bengali Movies', region: 'Both' },
  { cmtitle: 'Category:Bengali_musical_instruments', category: 'Bengali Culture', region: 'Both' },
];

const WIKI_BN_BENGALI_CATEGORIES: Array<{ cmtitle: string; category: WordCategory; region: Region }> = [
  { cmtitle: 'বিষয়শ্রেণী:বাঙালি_খাবার', category: 'Bengali Food', region: 'Both' },
  { cmtitle: 'বিষয়শ্রেণী:পশ্চিমবঙ্গের_উৎসব', category: 'Bengali Festivals', region: 'West Bengal' },
  { cmtitle: 'বিষয়শ্রেণী:বাংলাদেশের_উৎসব', category: 'Bengali Festivals', region: 'Bangladesh' },
];

const WIKIDATA_BENGALI_QUERIES: Array<{ query: string; category: WordCategory; region: Region }> = [
  { query: 'Bengali sweet', category: 'Bengali Food', region: 'Both' },
  { query: 'Bengali dish', category: 'Bengali Food', region: 'Both' },
  { query: 'Kolkata landmark', category: 'Famous Places', region: 'West Bengal' },
  { query: 'Dhaka landmark', category: 'Famous Places', region: 'Bangladesh' },
];

function cleanCandidateTitle(raw: string): string {
  return raw
    .replace(/_/g, ' ')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function sleep(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface DiscoveryRunOptions {
  forcePending?: boolean;
  maxCategoriesPerRun?: number;
  maxVerifyPerRun?: number;
}

export class WordDiscoveryService {
  private running = false;

  constructor(
    private readonly store: DataStore = defaultStore,
    private readonly fetchFn: typeof fetch = fetch,
    private readonly requestDelayMs = 300,
  ) {}

  isRunning(): boolean {
    return this.running;
  }

  private async resolveBnTitlesViaLanglinks(bnTitles: string[]): Promise<string[]> {
    const cleanBn = bnTitles
      .map((t) => t.trim())
      .filter((t) => t && !t.includes(':') && t !== 'প্রধান_পাতা')
      .slice(0, 45);
    if (cleanBn.length === 0) return [];

    try {
      const url = `https://bn.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(cleanBn.join('|'))}&prop=langlinks&lllang=en&lllimit=50&redirects=1&format=json`;
      const res = await this.fetchFn(url, {
        headers: { 'User-Agent': 'AankibukiWordDiscoveryBot/1.0 (https://github.com/aankibuki)' },
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) return [];
      const data = (await res.json()) as {
        query?: {
          pages?: Record<string, { langlinks?: Array<{ '*': string }> }>;
        };
      };
      const out: string[] = [];
      for (const page of Object.values(data.query?.pages ?? {})) {
        const enTitle = page.langlinks?.[0]?.['*'];
        if (enTitle) {
          out.push(cleanCandidateTitle(enTitle));
        }
      }
      return out;
    } catch {
      return [];
    }
  }

  /**
   * Discovers strictly well-known Bengali/Banglish cultural words (foods, sweets, festivals,
   * landmarks, instruments) — never random trending news or non-Bengali topics.
   */
  async runDiscovery(
    trigger: 'manual' | 'scheduled' | 'startup' = 'manual',
    options?: DiscoveryRunOptions,
  ): Promise<DiscoveryRunLog> {
    if (this.running) {
      throw new Error('Word discovery run already in progress');
    }
    this.running = true;
    const startedAt = new Date().toISOString();
    const candidates: DiscoveredCandidate[] = [];
    const sourceSummary: Record<string, number> = {
      wikipedia: 0,
      wikidata: 0,
      ai_suggested: 0,
      rejected_obscure: 0,
      auto_approved: 0,
    };
    const errors: string[] = [];
    let networkSuccessCount = 0;

    try {
      // 1. Rotating Bengali Cultural English Wikipedia Categories (NO trending news!)
      const batchIndex = Number(this.store.getDiscoveryCursor('en_batch_idx') ?? '0');
      const enBatchSize = options?.maxCategoriesPerRun ?? 3;
      const selectedEn = Array.from(
        { length: Math.min(enBatchSize, WIKI_EN_BENGALI_CATEGORIES.length) },
        (_, i) => WIKI_EN_BENGALI_CATEGORIES[(batchIndex + i) % WIKI_EN_BENGALI_CATEGORIES.length]!,
      );
      this.store.setDiscoveryCursor(
        'en_batch_idx',
        String((batchIndex + enBatchSize) % WIKI_EN_BENGALI_CATEGORIES.length),
      );

      for (const spec of selectedEn) {
        try {
          const cursorKey = `wiki_en:${spec.cmtitle}`;
          const cont = this.store.getDiscoveryCursor(cursorKey);
          const url =
            `https://en.wikipedia.org/w/api.php?action=query&list=categorymembers&cmtitle=${encodeURIComponent(spec.cmtitle)}&cmlimit=35&cmtype=page&format=json` +
            (cont ? `&cmcontinue=${encodeURIComponent(cont)}` : '');
          const res = await this.fetchFn(url, {
            headers: { 'User-Agent': 'AankibukiWordDiscoveryBot/1.0 (https://github.com/aankibuki)' },
            signal: AbortSignal.timeout(5000),
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = (await res.json()) as {
            continue?: { cmcontinue?: string };
            query?: { categorymembers?: Array<{ title?: string }> };
          };
          networkSuccessCount++;
          this.store.setDiscoveryCursor(cursorKey, data.continue?.cmcontinue);

          for (const member of data.query?.categorymembers ?? []) {
            const title = cleanCandidateTitle(member.title ?? '');
            if (isWellKnownCandidateShape(title).ok) {
              candidates.push({
                word: title,
                source: 'wikipedia',
                category: spec.category,
                region: spec.region,
              });
              sourceSummary.wikipedia = (sourceSummary.wikipedia ?? 0) + 1;
            }
          }
        } catch (err) {
          errors.push(`wiki-en(${spec.cmtitle}): ${err instanceof Error ? err.message : String(err)}`);
        }
        await sleep(this.requestDelayMs);
      }

      // 2. Bengali Wikipedia Cultural Categories -> resolved strictly via official langlinks
      const bnIdx = Number(this.store.getDiscoveryCursor('bn_batch_idx') ?? '0');
      const specBn = WIKI_BN_BENGALI_CATEGORIES[bnIdx % WIKI_BN_BENGALI_CATEGORIES.length]!;
      this.store.setDiscoveryCursor('bn_batch_idx', String((bnIdx + 1) % WIKI_BN_BENGALI_CATEGORIES.length));
      try {
        const cursorKey = `wiki_bn:${specBn.cmtitle}`;
        const cont = this.store.getDiscoveryCursor(cursorKey);
        const url =
          `https://bn.wikipedia.org/w/api.php?action=query&list=categorymembers&cmtitle=${encodeURIComponent(specBn.cmtitle)}&cmlimit=35&cmtype=page&format=json` +
          (cont ? `&cmcontinue=${encodeURIComponent(cont)}` : '');
        const res = await this.fetchFn(url, {
          headers: { 'User-Agent': 'AankibukiWordDiscoveryBot/1.0 (https://github.com/aankibuki)' },
          signal: AbortSignal.timeout(5000),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            continue?: { cmcontinue?: string };
            query?: { categorymembers?: Array<{ title?: string }> };
          };
          networkSuccessCount++;
          this.store.setDiscoveryCursor(cursorKey, data.continue?.cmcontinue);
          const resolved = await this.resolveBnTitlesViaLanglinks(
            (data.query?.categorymembers ?? []).map((m) => m.title ?? ''),
          );
          for (const title of resolved) {
            if (isWellKnownCandidateShape(title).ok) {
              candidates.push({
                word: title,
                source: 'wikipedia',
                category: specBn.category,
                region: specBn.region,
              });
              sourceSummary.wikipedia = (sourceSummary.wikipedia ?? 0) + 1;
            }
          }
        }
      } catch (err) {
        errors.push(`wiki-bn: ${err instanceof Error ? err.message : String(err)}`);
      }
      await sleep(this.requestDelayMs);

      // 3. Wikidata Bengali Cultural Entities
      const wdIdx = Number(this.store.getDiscoveryCursor('wd_batch_idx') ?? '0');
      const specWd = WIKIDATA_BENGALI_QUERIES[wdIdx % WIKIDATA_BENGALI_QUERIES.length]!;
      this.store.setDiscoveryCursor('wd_batch_idx', String((wdIdx + 1) % WIKIDATA_BENGALI_QUERIES.length));
      try {
        const offsetKey = `wd_off:${specWd.query}`;
        const prevOffset = Number(this.store.getDiscoveryCursor(offsetKey) ?? '0');
        const url = `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(specWd.query)}&language=en&limit=20&continue=${prevOffset}&format=json`;
        const res = await this.fetchFn(url, {
          headers: { 'User-Agent': 'AankibukiWordDiscoveryBot/1.0 (https://github.com/aankibuki)' },
          signal: AbortSignal.timeout(5000),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            'search-continue'?: number;
            search?: Array<{ label?: string }>;
          };
          networkSuccessCount++;
          const nextCont = data['search-continue'];
          this.store.setDiscoveryCursor(offsetKey, nextCont ? String(nextCont) : undefined);

          for (const item of data.search ?? []) {
            const title = cleanCandidateTitle(item.label ?? '');
            if (isWellKnownCandidateShape(title).ok) {
              candidates.push({
                word: title,
                source: 'wikidata',
                category: specWd.category,
                region: specWd.region,
              });
              sourceSummary.wikidata = (sourceSummary.wikidata ?? 0) + 1;
            }
          }
        }
      } catch (err) {
        errors.push(`wikidata(${specWd.query}): ${err instanceof Error ? err.message : String(err)}`);
      }

      // 4. Optional AI-Suggested Household Bengali Words Only (never trending news)
      if (env.geminiApiKey) {
        try {
          const aiWords = await this.fetchAiSuggestionsGemini(env.geminiApiKey);
          networkSuccessCount++;
          for (const w of aiWords) {
            if (isWellKnownCandidateShape(w).ok) {
              candidates.push({
                word: w,
                source: 'ai_suggested',
              });
              sourceSummary.ai_suggested = (sourceSummary.ai_suggested ?? 0) + 1;
            }
          }
        } catch (err) {
          errors.push(`gemini: ${err instanceof Error ? err.message : String(err)}`);
        }
      }

      // Strict Verification: Bengali Cultural Relevance + Drawable Shape + Well-Known Popularity
      const existingKeys = this.store.getExistingCanonicalKeys();
      const engineCfg = this.store.getEngineConfig();
      const autoApprove = !options?.forcePending && engineCfg.autoApproveValidatedDiscovery;

      let queuedPendingCount = 0;
      let autoApprovedCount = 0;
      let skippedDuplicateCount = 0;
      let verifiedCount = 0;
      const maxVerify = options?.maxVerifyPerRun ?? 25;
      const seenBatchKeys = new Set<string>();

      for (const c of candidates) {
        const key = canonicalKey(c.word);
        if (!key || seenBatchKeys.has(key) || existingKeys.has(key)) {
          skippedDuplicateCount++;
          continue;
        }
        seenBatchKeys.add(key);

        if (verifiedCount >= maxVerify) {
          break;
        }
        verifiedCount++;

        const check = await verifyCandidateIsWellKnown(c.word, this.fetchFn, c.category);
        await sleep(this.requestDelayMs);

        if (!check.wellKnown) {
          sourceSummary.rejected_obscure = (sourceSummary.rejected_obscure ?? 0) + 1;
          continue;
        }

        const verifiedKey = canonicalKey(check.canonicalTitle);
        if (!verifiedKey || existingKeys.has(verifiedKey)) {
          skippedDuplicateCount++;
          continue;
        }

        const difficulty = inferDifficulty(check.canonicalTitle);
        const result = this.store.addWordCandidate({
          word: check.canonicalTitle,
          category: check.category ?? c.category,
          difficulty,
          region: c.region ?? 'Both',
          source: c.source,
          confidence: check.confidence,
          approved: autoApprove,
        });

        if (result.valid) {
          existingKeys.add(verifiedKey);
          if (autoApprove) {
            autoApprovedCount++;
          } else {
            queuedPendingCount++;
          }
        } else if (result.reason?.toLowerCase().includes('duplicate')) {
          skippedDuplicateCount++;
        }
      }

      sourceSummary.auto_approved = autoApprovedCount;

      const status: DiscoveryRunLog['status'] =
        networkSuccessCount === 0
          ? 'offline_fallback'
          : errors.length > 0
            ? 'partial'
            : 'success';

      const log: DiscoveryRunLog = {
        id: uuidv4(),
        startedAt,
        finishedAt: new Date().toISOString(),
        sourceSummary,
        discoveredCount: candidates.length,
        queuedPendingCount,
        skippedDuplicateCount,
        status,
        ...(errors.length > 0
          ? { error: `[${trigger}] ${errors.slice(0, 4).join(' | ')}` }
          : {}),
      };
      this.store.addDiscoveryLog(log);
      if (errors.length > 0) {
        this.store.addErrorLog('word-discovery', errors.slice(0, 3).join('; '));
      }
      return log;
    } finally {
      this.running = false;
    }
  }

  private async fetchAiSuggestionsGemini(apiKey: string): Promise<string[]> {
    const prompt =
      'Return a JSON array of 20 classic, household Romanized Bengali (Banglish) words that every Bengali person knows (famous foods, sweets, festivals, family words, daily objects, iconic places in Bengal). Do NOT include current news or obscure words. JSON array only.';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await this.fetchFn(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json' },
      }),
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const payload = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text ?? '[]';
    const parsed = JSON.parse(rawText);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  }
}

export const wordDiscoveryService = new WordDiscoveryService();
