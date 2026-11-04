// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { heardNotes, importInto, startEmpty } from './import-base';

async function heard(fileName: string, text: string): Promise<string[]> {
  const imported = await startEmpty();
  importInto(imported, fileName, new TextEncoder().encode(text));
  return heardNotes(imported);
}

// At 60 quarter notes a minute a quarter note lasts a second and a 32nd note an eighth of one.
const ABC_HEADER = 'X:1\nL:1/4\nQ:1/4=60\nK:C\n';

test('an ABC acciaccatura plays a 32nd note at the start of its main note', async () => {
  expect(await heard('song.abc', `${ABC_HEADER}{/g}A B\n`)).toEqual([
    '0.000 0.125 784.0',
    '0.125 0.875 440.0',
    '1.000 1.000 493.9',
  ]);
});

test('an ABC appoggiatura takes half its main note', async () => {
  expect(await heard('song.abc', `${ABC_HEADER}{g}A B\n`)).toEqual([
    '0.000 0.500 784.0',
    '0.500 0.500 440.0',
    '1.000 1.000 493.9',
  ]);
});
