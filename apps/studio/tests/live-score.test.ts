import { runHeadless } from '@rbs/engine';
import { expect, test } from 'vitest';
import { findLoopBrackets } from '../../../plugins/live-score/loop-brackets';
import { findScoreKeeper } from '../../../plugins/live-score/score-keeper';
import { layOutScore } from '../../../plugins/live-score/score-layout';
import { EVEN_TIMELINE, timeX } from '../../../plugins/live-score/timeline';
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

// repeat 2 { do chorus }, then do chorus once more; the chorus action plays one quarter note.
const CHORUS_PROJECT = {
  ...PROJECT,
  stacks: [
    { top: 's1', x: 20, y: 20 },
    { top: 'a1', x: 20, y: 300 },
  ],
  blocks: {
    s1: { name: 'logic.start', inside: { do: 'r1' } },
    r1: { name: 'logic.repeat', slots: { times: 2 }, inside: { do: 'c1' }, next: 'c2' },
    c1: { name: 'logic.do', slots: { name: 'chorus', inputs: [] } },
    c2: { name: 'logic.do', slots: { name: 'chorus', inputs: [] } },
    a1: { name: 'logic.action', slots: { name: 'chorus' }, inside: { do: 'n1' } },
    n1: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'p1' } },
    p1: { name: 'music.pitch', slots: { pitch: { name: 'sol', octave: 4 } } },
  },
};

test('notes an action plays when called inside a loop count in its bracket, and a call after it does not', async () => {
  const base = await startTestBase(['logic', 'music', 'tools', 'score', 'live-score']);
  openProject(base, JSON.stringify(CHORUS_PROJECT));
  const keeper = findScoreKeeper(base.kernel.apiFor('live-score'));

  await runLive(base);

  const thread = keeper.score.threads[0];
  const second = thread?.notes[1];
  if (thread === undefined || second === undefined) throw new Error('The chorus did not play');
  expect(thread.notes).toHaveLength(3);
  const brackets = findLoopBrackets(thread, EVEN_TIMELINE);
  expect(brackets.map(({ loop, passes, right }) => [loop, passes, right])).toEqual([
    ['r1', 2, timeX(EVEN_TIMELINE, second.start + second.length)],
  ]);
});

test('a wait in seconds is a rest on the live score, so the notes after it move on', async () => {
  const base = await startTestBase(['logic', 'music', 'tools', 'score', 'live-score']);
  const { n1, p1 } = PROJECT.blocks;
  // Two whole notes at 90 a minute.
  const wait = { name: 'logic.wait', slots: { seconds: 5.3333 }, next: 'n2' };
  const blocks = {
    ...PROJECT.blocks,
    n1: { ...n1, next: 'w1' },
    w1: wait,
    n2: { ...n1, inside: { do: 'p2' } },
    p2: p1,
  };
  openProject(base, JSON.stringify({ ...PROJECT, blocks }));

  await runLive(base);

  const notes = findScoreKeeper(base.kernel.apiFor('live-score')).score.threads[0]?.notes;
  expect(notes?.map((note) => note.bar)).toEqual([1, 3]);
});

test('a meter no sheet music can show, like 7 beats of 1/997, is left out, so a quarter note stays in one bar', async () => {
  const base = await startTestBase(['logic', 'music', 'tools', 'score', 'live-score']);
  const setMeter = { name: 'music.set-meter', slots: { beats: 7, value: '1/997' }, next: 'n1' };
  const s1 = { ...PROJECT.blocks.s1, inside: { do: 'm1' } };
  openProject(
    base,
    JSON.stringify({ ...PROJECT, blocks: { ...PROJECT.blocks, s1, m1: setMeter } }),
  );
  const api = base.kernel.apiFor('live-score');

  await runLive(base);

  const view = { isPianoRoll: false, isCondensed: false };
  const { threads } = layOutScore(api, findScoreKeeper(api).score, view);
  expect(threads[0]?.written.pitch?.measures).toHaveLength(1);
});
