import { expect, test } from 'vitest';
import type { NewBlock } from '@rbs/plugin-api';
import type { Key } from '../keys';
import type { Progression } from '../progression';
import { progressionBlocks } from '../write-blocks';

test('the blocks are set-key, set-meter, then a quarter note for each beat, holding its chord or a rest', () => {
  const key: Key = { tonic: 'D', mode: 'major' };
  const beats: Progression['beats'] = ['V7', undefined, undefined];
  const pitch = (name: string, octave: number) => ({
    name: 'music.pitch',
    slots: { pitch: { name, octave } },
  });
  const quarter = (inside: NewBlock[]) => ({
    name: 'music.note',
    slots: { value: '1/4' },
    inside: { do: inside },
  });

  expect(progressionBlocks({ key, beatsPerBar: 3, beats, cutOff: [] })).toEqual([
    { name: 'music.set-key', slots: { key: 'D', mode: 'major' } },
    { name: 'music.set-meter', slots: { beats: 3, value: '1/4' } },
    quarter([pitch('A', 4), pitch('C#', 5), pitch('E', 5), pitch('G', 5)]),
    quarter([{ name: 'music.rest' }]),
    quarter([{ name: 'music.rest' }]),
  ]);
});
