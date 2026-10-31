import { runHeadless } from '@rbs/engine';
import { expect, test } from 'vitest';
import { findScoreKeeper } from '../../../plugins/live-score/score-keeper';
import { openProject, runLive, startTestBase } from './test-base';

// One Start block named "melody" that plays sol 4 as a quarter note.
const PROJECT = {
  format: 1,
  id: 'p_live_score',
  title: 'Live score',
  created: '2026-10-31T00:00:00Z',
  modified: '2026-10-31T00:00:00Z',
  app: '0.6.0',
  plugins: [],
  settings: {},
  pluginData: {},
  assets: [],
  stacks: [{ top: 's1', x: 20, y: 20 }],
  blocks: {
    s1: { name: 'logic.start', slots: { name: 'melody' }, inside: { do: 'n1' } },
    n1: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'p1' } },
    p1: { name: 'music.pitch', slots: { pitch: { name: 'sol', octave: 4 } } },
  },
};

async function startWithLiveScore() {
  const base = await startTestBase(['logic', 'music', 'tools', 'score', 'live-score']);
  openProject(base, JSON.stringify(PROJECT));
  return { base, keeper: findScoreKeeper(base.kernel.apiFor('live-score')) };
}

test('Play draws what played: the thread, under its Start block name, with its note', async () => {
  const { base, keeper } = await startWithLiveScore();

  await runLive(base);

  expect(keeper.score.threads).toMatchObject([
    { id: 1, name: 'melody', notes: [{ pitches: [{ text: 'sol 4' }], bar: 1 }] },
  ]);
});

test('a headless render, like an export, draws nothing on the live score', async () => {
  const { base, keeper } = await startWithLiveScore();

  await runHeadless(base.runParts, { seed: 1 });

  expect(keeper.score.threads).toEqual([]);
});
