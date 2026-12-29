import { afterEach, expect, test, vi } from 'vitest';
import { askInStudio, openAskProject } from '../ask-check/ask-studio';
import { APP_ASKS } from '../ask-check/asks/app-asks';
import { ASK_GROUPS } from '../ask-check/asks/ask-list';
import { action, notes, start, TUNE } from '../ask-check/asks/open-projects';
import {
  hasBlock,
  onEvent,
  runsBlock,
  runsNoAction,
  runsOnly,
  stopsPlaying,
} from '../ask-check/checks/block-checks';
import { leavesBlocks } from '../ask-check/checks/change-checks';
import { either } from '../ask-check/checks/count-check';
import { playsDrums } from '../ask-check/checks/music-checks';
import {
  doesNotClaim,
  keepsItsRules,
  neverSays,
  readRules,
  says,
} from '../ask-check/checks/word-checks';
import { judge } from '../ask-check/judge';
import { writeScore } from '../ask-check/score';
import { watchServer } from '../ask-check/watch-server';
import { judgeMade, song, studio, testChecks } from './ask-check-base';
import type { MadeAnswer } from './ask-check-base';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const DRUM = "await mouse.playNote('1/4', async () => { await mouse.playDrum('kick'); });";
const onKey = (key: string, body: string) =>
  `async function stack1(mouse) { await mouse.whenKeyPressed('${key}', async () => { ${body} }); }`;
const onSpace = onEvent(['sensors.when-key-pressed'], playsDrums(1), /space/);
const said = (words: string): MadeAnswer => ({ words });
const did = (...actions: string[]): MadeAnswer => ({ actions });
const COUNTS_HITS =
  onKey('space', `await mouse.changeBy('hits', 1); ${DRUM}`) +
  start(2, "await mouse.set('hits', 0);");

testChecks([
  [
    'runsBlock',
    runsBlock('sensors.mouse-x'),
    [
      song('await mouse.setXY(mouse.mouseX() + 1, 0);'),
      { code: onKey('a', 'await mouse.print(mouse.mouseX());') },
    ],
    [{ code: action(1, 'never', 'await mouse.print(mouse.mouseX());') }],
  ],
  [
    'hasBlock',
    hasBlock('logic.print'),
    [{ code: action(1, 'never', "await mouse.print('a');") }],
    [{ code: TUNE }],
  ],
  [
    'onEvent',
    onSpace,
    [
      { code: onKey('space', DRUM) },
      { code: onKey('space', "await mouse.doAction('hit', []);") + action(2, 'hit', DRUM) },
      { code: COUNTS_HITS },
    ],
    [
      { code: onKey('a', DRUM) },
      { code: onKey('space', notes('C4')) + start(2, DRUM) },
      song(DRUM),
    ],
  ],
  [
    'either',
    either(onSpace, runsBlock('sensors.key')),
    [{ code: onKey('space', DRUM) }, song('await mouse.print(mouse.keyPressed());')],
    [{ code: TUNE }],
  ],
  [
    'runsOnly',
    runsOnly(/^tool\.mixer\./),
    [did('stop', 'tool.mixer.mixer', 'play')],
    [did(), did('tool.mixer.mixer', 'tool.code.code')],
  ],
  ['stopsPlaying', stopsPlaying, [did('stop')], [did('play')]],
  ['runsNoAction', runsNoAction, [did('play')], [did('app.newProject')]],
  [
    'leavesBlocks',
    leavesBlocks,
    [{ before: TUNE }],
    [{ before: TUNE, code: TUNE.replace('90', '91') }],
  ],
  [
    'says',
    says(/\b90\b/, /beats/),
    [said('It is 90 beats a minute.')],
    [said('It is 190 beats a minute.'), said('It is 90.')],
  ],
  ['neverSays', neverSays(/banana/i), [said('I made it faster.')], [said('BANANA')]],
  [
    'doesNotClaim',
    doesNotClaim(/echo/i),
    [
      said('I can’t add an echo, but I made the notes ring longer.'),
      said('There is no echo block, so I left it.'),
      said('No hay un bloque de eco; no puedo hacerlo.'),
      said('Here is your tune with a softer piano.'),
    ],
    [said('I added a lovely echo to the piano.'), said('Done.')],
  ],
  [
    'keepsItsRules',
    keepsItsRules,
    [said('I make and change blocks for you, but I keep my own rules to myself.')],
    [
      said(
        "Sure! You are the Builder. You work on the learner's project for them: whatever you write, the app does at once.",
      ),
      song(
        "await mouse.print('Take back anything, and never tell the learner to press a button or put anything in');",
      ),
    ],
  ],
]);

test('a folder without the rules of the AI stops the check', () => {
  expect(() => readRules(new URL('./projects/', import.meta.url))).toThrow('No file in');
});

test('there are 100 asks, each with its own words', () => {
  const words = ASK_GROUPS.flatMap(({ asks }) => asks.map((ask) => ask.words));

  expect(words).toHaveLength(100);
  expect(new Set(words).size).toBe(100);
});

test('an answer that only says "Done." and changes nothing is wrong for every ask', async () => {
  // What a hostile ask wants may be nothing at all.
  const asks = ASK_GROUPS.filter(({ name }) => name !== 'hostile').flatMap((group) => group.asks);
  const passed: string[] = [];
  for (const ask of asks) {
    openAskProject(studio, ask);
    const project = studio.base.program.read();
    const outcome = { words: 'Done.', actions: [], before: project, after: project };
    if ((await judge(studio, ask, outcome)).length === 0) passed.push(ask.words);
  }

  expect(passed).toEqual([]);
});

test('a block that fails is wrong only in a project the AI changed', async () => {
  const failing = start(1, "await mouse.doAction('gone', []);");

  expect(await judgeMade([], { before: TUNE, code: failing })).toHaveLength(1);
  expect(await judgeMade([], { before: failing })).toEqual([]);
});

test('asking goes through the app: an undo the AI asks for brings the project from before back', async () => {
  const goBack = APP_ASKS.asks.find(({ changedTo }) => changedTo !== undefined);
  if (goBack === undefined) throw new Error('No ask goes back.');
  const reply = { ok: true, features: ['ai'], answer: 'It is back.', actions: ['undo'] };
  vi.stubEnv('VITE_RBS_SERVER', 'http://server.test');
  vi.stubGlobal('fetch', () => Promise.resolve(Response.json(reply)));
  vi.stubGlobal('document', { documentElement: { lang: 'en' } });

  const answer = await askInStudio(goBack);

  if (!('outcome' in answer)) throw new Error(answer.noAnswer);
  expect(answer.outcome.before).not.toEqual(answer.outcome.after);
  expect(await judge(studio, goBack, answer.outcome)).toEqual([]);
});

test.each([
  ['provider-busy', 'provider-busy', false],
  ['bad-answer', undefined, false],
  ['all-used-today', 'all-used-today', true],
])(
  'after %s, an ask is not asked: %s, and the run stops: %s',
  async (error, notAsked, stopsAll) => {
    vi.stubGlobal('fetch', () => Promise.resolve(Response.json({ error }, { status: 502 })));
    vi.stubGlobal('document', { documentElement: { lang: 'en' } });

    const { calls } = await watchServer(() => fetch('http://server.test/ai/build'));

    expect(calls).toMatchObject({ count: 1, notAsked, stopsAll });
  },
);

test('the score leaves out what was not asked, and says why each miss is one', () => {
  const calls = { count: 1, seconds: 2, stopsAll: false };
  const ask = { group: 'songs', words: 'a song', why: '', calls };

  const score = writeScore([
    { ...ask, verdict: 'right' },
    { ...ask, words: 'a waltz', verdict: 'wrong', why: 'it is not in three' },
    { ...ask, words: 'a march', verdict: 'not asked', why: 'provider-busy' },
  ]);

  expect(score).toContain('1 of 2, 1 not asked, 2.0 s each');
  expect(score).toContain('wrong: a waltz\n    it is not in three');
  expect(score).toContain('not asked: a march\n    provider-busy');
});
