import { CATALOG_FOOD_CULTURE, type SeedTuple } from './catalogFoodCulture.js';
import { CATALOG_POP_MEDIA } from './catalogPopMedia.js';
import { CATALOG_WORLD_PLACES } from './catalogWorldPlaces.js';
import { CATALOG_HOME_LIFE } from './catalogHomeLife.js';
import { CATALOG_HERITAGE_LIT } from './catalogHeritageLit.js';
import { CATALOG_EXTENDED_LIFE_FUN } from './catalogExtendedLifeFun.js';
import { CATALOG_EXTENDED_WB_BD } from './catalogExtendedWB_BD.js';
import { CATALOG_EXTENDED_MEGA } from './catalogExtendedMega.js';
import { CATALOG_USER_BANGLA_PACK } from './catalogUserBanglaPack.js';
import { CATALOG_USER_EXPANDED_2 } from './catalogUserExpanded2.js';
import { CATALOG_USER_EXPANDED_3 } from './catalogUserExpanded3.js';
import { CATALOG_USER_EXPANDED_4 } from './catalogUserExpanded4.js';
import { CATALOG_USER_EXPANDED_5 } from './catalogUserExpanded5.js';
import { CATALOG_MEANING_FOCUSED } from './catalogMeaningFocused.js';
import { CATALOG_MEANING_FOCUSED_2 } from './catalogMeaningFocused2.js';
import { WordEntry } from '../types.js';
import { validateAndBuildWord } from '../word-engine/wordValidator.js';

const ALL_RAW_CATALOGS: readonly (readonly SeedTuple[])[] = [
  CATALOG_FOOD_CULTURE,
  CATALOG_POP_MEDIA,
  CATALOG_WORLD_PLACES,
  CATALOG_HOME_LIFE,
  CATALOG_HERITAGE_LIT,
  CATALOG_EXTENDED_LIFE_FUN,
  CATALOG_EXTENDED_WB_BD,
  CATALOG_EXTENDED_MEGA,
  CATALOG_USER_BANGLA_PACK,
  CATALOG_USER_EXPANDED_2,
  CATALOG_USER_EXPANDED_3,
  CATALOG_USER_EXPANDED_4,
  CATALOG_USER_EXPANDED_5,
  CATALOG_MEANING_FOCUSED,
  CATALOG_MEANING_FOCUSED_2,
];

export function buildCuratedWordDatabase(): {
  words: WordEntry[];
  skippedDuplicates: number;
  invalidCount: number;
} {
  const existingKeys = new Set<string>();
  const words: WordEntry[] = [];
  let skippedDuplicates = 0;
  let invalidCount = 0;
  const nowIso = '2026-12-01T00:00:00.000Z';

  for (const catalog of ALL_RAW_CATALOGS) {
    for (const [word, alts, category, difficulty, region] of catalog) {
      const res = validateAndBuildWord(
        {
          word,
          alternatives: [...alts],
          category,
          difficulty,
          region,
          source: 'curated',
          confidence: 1.0,
          approved: true,
        },
        existingKeys,
        nowIso,
      );
      if (res.valid && res.entry) {
        words.push(res.entry);
      } else if (res.reason?.startsWith('Duplicate')) {
        skippedDuplicates++;
      } else {
        invalidCount++;
      }
    }
  }

  return { words, skippedDuplicates, invalidCount };
}
