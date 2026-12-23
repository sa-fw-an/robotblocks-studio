import { expect, test } from 'vitest';
import { readExampleFile } from './example-base';
import { runMusicText } from './music-base';

// Each repeat of the example: a do, six steps up, five steps down, then a long do.
const NOTES_PER_REPEAT = 13;
const A4_HZ = 440;
const SEMITONES_PER_OCTAVE = 12;

function semitonesFromA4(hz: number): number {
  return Math.round(SEMITONES_PER_OCTAVE * Math.log2(hz / A4_HZ));
}

test('scalar steps inside a transpose follow the written scale, so each repeat is the first one moved down', async () => {
  const run = await runMusicText(readExampleFile('arpeggios-extended-to-13th.json'));
  const heard = run.bookings.notes.map((note) => semitonesFromA4(note.hz));
  const first = heard.slice(0, NOTES_PER_REPEAT);
  expect(heard.length).toBeGreaterThan(NOTES_PER_REPEAT);

  // The example transposes each repeat a whole step (2 semitones) lower than the one before.
  for (let repeat = 1; repeat * NOTES_PER_REPEAT < heard.length; repeat += 1) {
    const start = repeat * NOTES_PER_REPEAT;
    const expected = first.map((semitones) => semitones - 2 * repeat);
    expect(heard.slice(start, start + NOTES_PER_REPEAT)).toEqual(expected);
  }
});
