import { expect, test } from 'vitest';
import { heardNotes, importInto, startEmpty } from './import-base';

const TUNE = 'X:1\nT:Quarter tones\nM:4/4\nL:1/4\nQ:1/4=60\nK:C\nC ^/C- ^/C D |\n';
// C4, half a semitone above it, and D4.
const [C4, QUARTER_ABOVE, D4] = ['261.6', '269.3', '293.7'];

test('an ABC quarter tone sounds half a semitone above its letter, and a tie holds it', async () => {
  const base = await startEmpty();

  importInto(base, 'song.abc', new TextEncoder().encode(TUNE));

  expect(await heardNotes(base)).toEqual([
    `0.000 1.000 ${C4}`,
    `1.000 2.000 ${QUARTER_ABOVE}`,
    `3.000 1.000 ${D4}`,
  ]);
});
