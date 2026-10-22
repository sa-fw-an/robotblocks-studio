import type { ProjectSlotValue } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { block, noteOf, times } from './music-rhythm-project';
import { expectExactNotes, runStacks } from './music-rhythm-timing';

// Each test is one of "Every music block in 11 has a golden timing test" (12 §8), for the Tone
// palette and the crescendo and vibrato blocks; none of them may move a note.

const NOTE_VALUES = ['1/4', '1/8', '1/8'];

function notesInside(name: string, slots: Record<string, ProjectSlotValue>) {
  return [
    block(
      name,
      slots,
      NOTE_VALUES.map((value) => noteOf(value)),
    ),
    noteOf('1/4'),
  ];
}

async function runHolder(name: string, slots: Record<string, ProjectSlotValue>) {
  const result = await runStacks([notesInside(name, slots)]);
  expectExactNotes(result.messages, [...NOTE_VALUES, '1/4']);
  return result.bookings.notes;
}

test('golden timing: tremolo keeps every note in time and books its effect on the notes inside', async () => {
  const notes = await runHolder('music.tremolo', { rate: 10, depth: 50 });

  expect(notes.map((booking) => booking.effects?.length ?? 0)).toEqual([1, 1, 1, 0]);
});

test('golden timing: chorus keeps every note in time and books its effect on the notes inside', async () => {
  const notes = await runHolder('music.chorus', { rate: 1.5, delay: 3.5, depth: 70 });

  expect(notes[0]?.effects).toEqual([{ kind: 'chorus', rateHz: 1.5, delayMs: 3.5, depth: 70 }]);
});

test('golden timing: phaser keeps every note in time and books its effect on the notes inside', async () => {
  const notes = await runHolder('music.phaser', { rate: 0.5, octaves: 3, base: 392 });

  expect(notes[0]?.effects).toEqual([{ kind: 'phaser', rateHz: 0.5, octaves: 3, baseHz: 392 }]);
});

test('golden timing: distortion keeps every note in time and books its effect on the notes inside', async () => {
  const notes = await runHolder('music.distortion', { amount: 40 });

  expect(notes[0]?.effects).toEqual([{ kind: 'distortion', amount: 40 }]);
});

test('golden timing: harmonic keeps every note in time and swaps each pitch for twice its hertz, as v3 does', async () => {
  const notes = await runHolder('music.harmonic', { harmonic: 1 });

  expect(notes).toHaveLength(4);
  expect(notes[0]?.hz).toBe((notes[3]?.hz ?? 0) * 2);
});

test('golden timing: vibrato keeps every note in time and wobbles 6 times a second for 1/16', async () => {
  const notes = await runHolder('music.vibrato', { intensity: 5, rate: '1/16' });

  expect(notes[0]?.vibrato).toEqual({ depth: 5, rateHz: 6 });
});

test('golden timing: crescendo keeps every note in time, makes each note louder, then the volume goes back as in v3', async () => {
  const notes = await runHolder('music.crescendo', { change: 5 });

  expect(notes.map((booking) => booking.volume)).toEqual([50, 55, 60, 50]);
});

test('golden timing: decrescendo keeps every note in time and makes each note softer', async () => {
  const notes = await runHolder('music.decrescendo', { change: 5 });

  expect(notes.map((booking) => booking.volume)).toEqual([50, 45, 40, 50]);
});

test('golden timing: set default instrument keeps every note in time and changes the instrument', async () => {
  const { messages, bookings } = await runStacks([
    [
      noteOf('1/4'),
      block('music.set-default-instrument', { instrument: 'sound.piano' }),
      ...times(2, noteOf('1/8')),
    ],
  ]);

  expectExactNotes(messages, ['1/4', '1/8', '1/8']);
  expect(bookings.notes.map((booking) => booking.instrument)).toEqual([
    'sound.electronic-synth',
    'sound.piano',
    'sound.piano',
  ]);
});
