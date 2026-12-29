import { readdirSync, readFileSync, statSync } from 'node:fs';
import { expect, test } from 'vitest';

const DIR = 'src/assets/texturen/', files = readdirSync(DIR);

test('010 FR-004: jede Fototextur steht mit Quelle und CC0 in THIRD_PARTY.md', () => {
  const text = readFileSync('THIRD_PARTY.md', 'utf8');
  for (const n of new Set(files.map((f) => f.replace(/-(farbe|normal)\.webp$/, ''))))
    expect(text).toMatch(new RegExp(`\\| \`${n}\` \\| \\[\\w+\\]\\(https://polyhaven\\.com/a/\\w+\\) \\| CC0 1\\.0 \\|`));
});
test('010 SC-002: Texturen zusammen unter 6 MB', () => {
  expect(files.length).toBe(18);
  expect(files.reduce((s, f) => s + statSync(DIR + f).size, 0)).toBeLessThan(6e6);
});
