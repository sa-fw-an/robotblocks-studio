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

// One quarter note a division, at 60 quarter notes a minute: a grace note, then A4 and B4 as quarter notes.
function score(grace: string): string {
  const pitch = (step: string, octave: number) =>
    `<pitch><step>${step}</step><octave>${String(octave)}</octave></pitch>`;
  const measure =
    '<attributes><divisions>1</divisions></attributes><sound tempo="60"/>' +
    `<note>${grace}${pitch('G', 5)}<type>eighth</type></note>` +
    `<note>${pitch('A', 4)}<duration>1</duration></note>` +
    `<note>${pitch('B', 4)}<duration>1</duration></note>`;
  return (
    '<score-partwise><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>' +
    `<part id="P1"><measure>${measure}</measure></part></score-partwise>`
  );
}

test('a MusicXML slashed grace note plays a 32nd note at the start of its main note', async () => {
  expect(await heard('song.musicxml', score('<grace slash="yes"/>'))).toEqual([
    '0.000 0.125 784.0',
    '0.125 0.875 440.0',
    '1.000 1.000 493.9',
  ]);
});

test('a MusicXML unslashed grace note plays its written eighth note', async () => {
  expect(await heard('song.musicxml', score('<grace/>'))).toEqual([
    '0.000 0.500 784.0',
    '0.500 0.500 440.0',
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
