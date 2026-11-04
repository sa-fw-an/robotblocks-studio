import { expect, test } from 'vitest';
import { heardNotes, importInto, readFile, startEmpty } from './import-base';

function encode(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

test('an ABC voice plays the instrument of its %%MIDI program', async () => {
  const tune = 'X:1\nV:1\n%%MIDI program 40\nV:2\n%%MIDI program 73\nK:C\n[V:1] c\n[V:2] C\n';
  const read = readFile(await startEmpty(), 'song.abc', encode(tune));

  const parts = 'songs' in read ? (read.songs[0]?.song.parts ?? []) : [];
  expect(parts.map((part) => part.instrument)).toEqual(['sound.violin', 'sound.flute']);
});

test('an ABC voice on %%MIDI channel 10 plays each pitch as its General MIDI drum', async () => {
  const tune = 'X:1\nL:1/4\nQ:1/4=60\nK:C\n%%MIDI channel 10\n^F,, D,,\n';
  const imported = await startEmpty();

  importInto(imported, 'song.abc', encode(tune));

  expect(await heardNotes(imported)).toEqual(['0.000 drums.hi-hat', '1.000 drums.snare']);
});
