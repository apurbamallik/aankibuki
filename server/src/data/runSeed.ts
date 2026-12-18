import { buildCuratedWordDatabase } from './seedCatalog.js';

const { words, skippedDuplicates, invalidCount } = buildCuratedWordDatabase();

const byCategory: Record<string, number> = {};
const byDifficulty: Record<string, number> = {};
const byRegion: Record<string, number> = {};

for (const w of words) {
  byCategory[w.category] = (byCategory[w.category] ?? 0) + 1;
  byDifficulty[w.difficulty] = (byDifficulty[w.difficulty] ?? 0) + 1;
  byRegion[w.region] = (byRegion[w.region] ?? 0) + 1;
}

console.log('=== AANKIBUKI CURATED WORD CATALOG REPORT ===');
console.log(`Total Unique Valid Words : ${words.length}`);
console.log(`Skipped Duplicates       : ${skippedDuplicates}`);
console.log(`Invalid Entries          : ${invalidCount}`);
console.log('By Difficulty            :', byDifficulty);
console.log('By Region                :', byRegion);
console.log('By Category (sorted)     :');
for (const [cat, count] of Object.entries(byCategory).sort((a, b) => a[1] - b[1])) {
  console.log(`  ${cat.padEnd(28)}: ${count}`);
}
if (words[0]) {
  console.log('Sample Entry             :', JSON.stringify(words[0]));
}
