import type { TemplateBlock } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { projectOfExamples } from './example-project';
import { runMusicText } from './music-base';

function doublyOf(interval: TemplateBlock): TemplateBlock {
  return { name: 'music.doubly', plugged: { interval } };
}

const AUGMENTED_4: TemplateBlock = {
  name: 'music.interval-name',
  slots: { interval: 'augmented-4' },
};

// The hertz a note of A4 (440 hertz) plays inside a semitone interval of this many semitones.
async function hertzWithInterval(semitones: TemplateBlock): Promise<number[]> {
  const a4 = { name: 'music.pitch', slots: { pitch: { name: 'A', octave: 4 } } };
  const block = {
    name: 'music.semitone-interval',
    plugged: { semitones },
    inside: { do: [{ name: 'music.note', inside: { do: [a4] } }] },
  };
  const run = await runMusicText(await projectOfExamples([block]));
  return run.bookings.notes.map((note) => Math.round(note.hz));
}

test('a doubly augmented 4 plays as far as a perfect 5: A4 with E5', async () => {
  expect(await hertzWithInterval(doublyOf(AUGMENTED_4))).toEqual([440, 659]);
});

test('doubly around doubly widens an augmented 4 once more: A4 with F5', async () => {
  expect(await hertzWithInterval(doublyOf(doublyOf(AUGMENTED_4)))).toEqual([440, 698]);
});
