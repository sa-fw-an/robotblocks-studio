import { expect, test } from 'vitest';
import type { Key } from '../keys';
import { progressionBlocks } from '../write-blocks';

test('the blocks start with set-key for the progression’s key and mode', () => {
  const [setKey] = progressionBlocks({
    key: { tonic: 'D', mode: 'minor' },
    beatsPerBar: 4,
    beats: [],
    cutOff: [],
  });

  expect(setKey).toEqual({ name: 'music.set-key', slots: { key: 'D', mode: 'minor' } });
});

test('after set-key comes set-meter with the beats a bar, each a quarter note', () => {
  const key: Key = { tonic: 'C', mode: 'major' };

  const [, setMeter] = progressionBlocks({ key, beatsPerBar: 3, beats: [], cutOff: [] });

  expect(setMeter).toEqual({ name: 'music.set-meter', slots: { beats: 3, value: '1/4' } });
});

test('each beat with a chord is a quarter note holding the chord’s pitches, spelled for the key', () => {
  const key: Key = { tonic: 'D', mode: 'major' };

  const [, , note] = progressionBlocks({ key, beatsPerBar: 4, beats: ['V7'], cutOff: [] });

  expect(note?.name).toBe('music.note');
  expect(note?.slots).toEqual({ value: '1/4' });
  expect(note?.inside?.do?.map((pitch) => pitch.slots?.pitch)).toEqual([
    { name: 'A', octave: 4 },
    { name: 'C#', octave: 5 },
    { name: 'E', octave: 5 },
    { name: 'G', octave: 5 },
  ]);
});

test('an empty beat is a quarter note holding a rest', () => {
  const key: Key = { tonic: 'C', mode: 'major' };

  const [, , , rest] = progressionBlocks({
    key,
    beatsPerBar: 4,
    beats: ['I', undefined],
    cutOff: [],
  });

  expect(rest).toEqual({
    name: 'music.note',
    slots: { value: '1/4' },
    inside: { do: [{ name: 'music.rest' }] },
  });
});
