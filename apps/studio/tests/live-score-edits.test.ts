import { fractionToText } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { toggleTie } from '../../../plugins/live-score/edit-tie';
import { toggleTuplet } from '../../../plugins/live-score/edit-tuplet';
import { findScoreKeeper } from '../../../plugins/live-score/score-keeper';
import { openProject, runLive, startTestBase } from './test-base';

// Two quarter-note chords back to back: C4 and E4, then C4 and G4.
const CHORDS = {
  format: 1,
  id: 'p_live_score_edits',
  title: 'Live score edits',
  created: '2026-11-03T00:00:00Z',
  modified: '2026-11-03T00:00:00Z',
  app: '0.7.1',
  plugins: [],
  settings: {},
  pluginData: {},
  assets: [],
  stacks: [{ top: 's1', x: 20, y: 20 }],
  blocks: {
    s1: { name: 'logic.start', inside: { do: 'n1' } },
    n1: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'p1' }, next: 'n2' },
    p1: { name: 'music.pitch', slots: { pitch: { name: 'C', octave: 4 } }, next: 'p2' },
    p2: { name: 'music.pitch', slots: { pitch: { name: 'E', octave: 4 } } },
    n2: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'p3' } },
    p3: { name: 'music.pitch', slots: { pitch: { name: 'C', octave: 4 } }, next: 'p4' },
    p4: { name: 'music.pitch', slots: { pitch: { name: 'G', octave: 4 } } },
  },
};

async function playChords() {
  const base = await startTestBase(['logic', 'music', 'tools', 'score', 'live-score']);
  openProject(base, JSON.stringify(CHORDS));
  const api = base.kernel.apiFor('live-score');
  const keeper = findScoreKeeper(api);
  await runLive(base);
  return { base, api, keeper };
}

test('T on a chord ties it to the next chord with a tie block, holding only the pitch they share', async () => {
  const { base, api, keeper } = await playChords();

  toggleTie(api, keeper, 'n1', 0);
  await runLive(base);

  const blocks = api.program.read().blocks;
  const tie = blocks.s1?.inside?.do ?? '';
  expect(blocks[tie]).toMatchObject({ name: 'music.tie', inside: { do: 'n1' } });
  expect(blocks.n1?.next).toBe('n2');
  const second = keeper.score.threads[0]?.notes[1];
  expect(second?.pitches.map(({ text, isHeld }) => [text, isHeld])).toEqual([
    ['C 4', true],
    ['G 4', false],
  ]);
});

test('T again takes the tie block away, and Undo brings it back', async () => {
  const { base, api, keeper } = await playChords();
  const untied = structuredClone(api.program.read().blocks);
  toggleTie(api, keeper, 'n1', 0);
  const tied = structuredClone(api.program.read().blocks);
  await runLive(base);

  toggleTie(api, keeper, 'n1', 0);

  expect(api.program.read().blocks).toEqual(untied);
  base.program.undo();
  expect(api.program.read().blocks).toEqual(tied);
});

test('3 on the first of three quarter notes makes them a triplet: each plays a third of a half note', async () => {
  const quarters = {
    ...CHORDS,
    blocks: {
      s1: { name: 'logic.start', inside: { do: 'n1' } },
      n1: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'p1' }, next: 'n2' },
      n2: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'p2' }, next: 'n3' },
      n3: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'p3' } },
      p1: { name: 'music.pitch', slots: { pitch: { name: 'C', octave: 4 } } },
      p2: { name: 'music.pitch', slots: { pitch: { name: 'D', octave: 4 } } },
      p3: { name: 'music.pitch', slots: { pitch: { name: 'E', octave: 4 } } },
    },
  };
  const base = await startTestBase(['logic', 'music', 'tools', 'score', 'live-score']);
  openProject(base, JSON.stringify(quarters));
  const api = base.kernel.apiFor('live-score');
  const keeper = findScoreKeeper(api);
  await runLive(base);

  toggleTuplet(api, keeper, { noteBlock: 'n1', at: 0 }, 3);
  await runLive(base);

  const notes = keeper.score.threads[0]?.notes ?? [];
  expect(notes.map(({ noteValue }) => fractionToText(noteValue))).toEqual(['1/6', '1/6', '1/6']);
});
