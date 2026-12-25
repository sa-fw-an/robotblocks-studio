import type { Block, HeadlessRender } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { readSong } from '../../../plugins/play-along/read-song';
import type { Song } from '../../../plugins/play-along/song';
import { openProject, startTestBase } from './test-base';

const COMMON_TIME = { meter: { beats: 4, barLength: 1 }, secondsPerWhole: 240 / 90, pickup: 0 };

type Blocks = Record<string, Block>;

// A note holding one pitch in octave 4, and the block after it.
function noteBlocks(id: string, pitch: string, next?: string): Blocks {
  const slots = { pitch: { name: pitch, octave: 4 } };
  return {
    [id]: {
      name: 'music.note',
      slots: { value: '1/4' },
      inside: { do: `${id}p` },
      ...(next !== undefined && { next }),
    },
    [`${id}p`]: { name: 'music.pitch', slots },
  };
}

async function renderBlocks(tops: string[], blocks: Blocks): Promise<HeadlessRender> {
  const project = {
    ...{ format: 1, id: 'p_play_along', title: 'Song', app: '0.6.0', plugins: [] },
    ...{ created: '2026-12-25T00:00:00Z', modified: '2026-12-25T00:00:00Z' },
    ...{ settings: {}, pluginData: {}, assets: [], blocks },
    stacks: tops.map((top) => ({ top, x: 20, y: 20 })),
  };
  const base = await startTestBase(['logic', 'sound', 'music', 'drums', 'tools', 'play-along']);
  openProject(base, JSON.stringify(project));
  const api = base.kernel.apiFor('play-along');
  return api.engine.renderHeadless(api.program.read(), { maxTime: 600 });
}

async function readBlocks(tops: string[], blocks: Blocks): Promise<Song> {
  const render = await renderBlocks(tops, blocks);
  return readSong(render, { a4: 440, barStartOf: () => COMMON_TIME });
}

// Each note's key, and its start and length in quarter notes at the usual tempo.
function notesOf(song: Song): number[][] {
  const quarter = 60 / 90;
  const notes = song.parts[0]?.notes ?? [];
  return notes.map(({ key, at, seconds }) => [
    key,
    ...[at, seconds].map((time) => Math.round((time / quarter) * 100) / 100),
  ]);
}

test('the notes of the real music plugin are a part to play, one key each', async () => {
  const song = await readBlocks(['s1'], {
    s1: { name: 'logic.start', inside: { do: 'n1' } },
    ...noteBlocks('n1', 'do', 'n2'),
    ...noteBlocks('n2', 'sol'),
  });

  expect(notesOf(song)).toEqual([
    [48, 0, 1],
    [55, 1, 1],
  ]);
  expect(song.parts[0]?.bars).toHaveLength(1);
});

test('two notes tied by a real tie are one press', async () => {
  const song = await readBlocks(['s1'], {
    s1: { name: 'logic.start', inside: { do: 't1' } },
    t1: { name: 'music.tie', inside: { do: 'n1' } },
    ...noteBlocks('n1', 'do', 'n2'),
    ...noteBlocks('n2', 'do'),
  });

  expect(notesOf(song)).toEqual([[48, 0, 2]]);
});

test('a stack of drums is no part, and a stack that plays forever is cut', async () => {
  const song = await readBlocks(['s1', 's2'], {
    s1: { name: 'logic.start', inside: { do: 'f1' } },
    f1: { name: 'logic.forever', inside: { do: 'n1' } },
    ...noteBlocks('n1', 're'),
    s2: { name: 'logic.start', inside: { do: 'n2' } },
    n2: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'd1' } },
    d1: { name: 'drums.play-drum', slots: { drum: 'snare' } },
  });

  expect(song.parts.map(({ stack }) => stack)).toEqual(['s1']);
  expect(song.isCut).toBe(true);
  expect(song.parts[0]?.notes.at(-1)?.at).toBeCloseTo(600);
});
