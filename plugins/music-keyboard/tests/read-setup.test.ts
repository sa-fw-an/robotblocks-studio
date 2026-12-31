import { expect, test } from 'vitest';
import type { ProjectBlock } from '@rbs/plugin-api';
import { readKeys, readTempo } from '../read-setup';
import { isTempo } from './is-tempo';
import { PITCHES } from './pitches-stand-in';

const C4 = 48;

function setupOf(blocks: ProjectBlock[]) {
  return blocks.map((block, index) => ({ id: `b${String(index)}`, block }));
}

function pitch(name: string, octave: number): ProjectBlock {
  return { name: 'music.pitch', slots: { pitch: { name, octave } } };
}

test('pitch blocks give piano keys low to high, each once, in solfège or letters', () => {
  const keys = readKeys(
    setupOf([pitch('sol', 4), pitch('do', 4), pitch('C', 4), pitch('F#', 4)]),
    PITCHES,
  );

  expect(keys).toEqual([
    { kind: 'pitch', semitone: C4 },
    { kind: 'pitch', semitone: C4 + 6 },
    { kind: 'pitch', semitone: C4 + 7 },
  ]);
});

test('drum keys come after the piano keys, then hertz keys low to high', () => {
  const keys = readKeys(
    setupOf([
      { name: 'music.hertz', slots: { hz: 880 } },
      { name: 'drums.play-drum', slots: { drum: 'kick' } },
      pitch('re', 4),
      { name: 'music.hertz', slots: { hz: 440 } },
      { name: 'drums.play-drum', slots: { drum: 'snare' } },
    ]),
    PITCHES,
  );

  expect(keys).toEqual([
    { kind: 'pitch', semitone: C4 + 2 },
    { kind: 'drum', drum: 'kick' },
    { kind: 'drum', drum: 'snare' },
    { kind: 'hertz', hertz: 440 },
    { kind: 'hertz', hertz: 880 },
  ]);
});

test('other blocks, and a pitch slot holding a plugged block, give no key', () => {
  const keys = readKeys(
    setupOf([
      { name: 'music.set-tempo', slots: { bpm: 90 } },
      { name: 'music.pitch', slots: { pitch: { block: 'v1' } } },
    ]),
    PITCHES,
  );

  expect(keys).toEqual([]);
});

test('the tempo is the first set-tempo, in quarter notes: 60 half notes a minute is 120', () => {
  const halfNotes = { bpm: 60, 'beat-value': '1/2' };

  expect(readTempo(setupOf([{ name: 'music.set-tempo', slots: halfNotes }]), isTempo)).toBe(120);
});

test('no set-tempo, or one holding a plugged block, gives no tempo', () => {
  expect(readTempo(setupOf([pitch('do', 4)]), isTempo)).toBeUndefined();
  expect(
    readTempo(setupOf([{ name: 'music.set-tempo', slots: { bpm: { block: 'v1' } } }]), isTempo),
  ).toBeUndefined();
});
