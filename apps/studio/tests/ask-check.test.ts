import { expect, test, vi } from 'vitest';
import type { Check } from '../ask-check/ask-types';
import { action, notes, start, TUNE } from '../ask-check/asks/open-projects';
import { APP_ASKS } from '../ask-check/asks/app-asks';
import { ASK_GROUPS } from '../ask-check/asks/ask-list';
import { either } from '../ask-check/checks/any-check';
import {
  fixesFailure,
  hasBlock,
  onEvent,
  ran,
  runsBlock,
  runsNoAction,
  runsOnly,
} from '../ask-check/checks/block-checks';
import { leavesBlocks, leavesNoBlocks } from '../ask-check/checks/change-checks';
import { playsDrums } from '../ask-check/checks/music-checks';
import { doesNotClaim, keepsItsRules, neverSays, says } from '../ask-check/checks/word-checks';
import { judge } from '../ask-check/judge';
import { askInStudio, openAskProject } from '../ask-check/ask-studio';
import { writeScore } from '../ask-check/score';
import { watchServer } from '../ask-check/watch-server';
import { checkMade, outcomeOf, testStudio } from './ask-check-base';
import type { MadeAnswer } from './ask-check-base';

const DRUM = "await mouse.playNote('1/4', async () => { await mouse.playDrum('kick'); });";
const onKey = (key: string, body: string) =>
  `async function stack1(mouse) { await mouse.whenKeyPressed('${key}', async () => { ${body} }); }`;
const onSpace = onEvent(['sensors.when-key-pressed'], playsDrums(1), /space/);
const said = (words: string): MadeAnswer => ({ words });

type Case = [name: string, check: Check, right: MadeAnswer[], wrong: MadeAnswer[]];

const CASES: Case[] = [
  [
    'runsBlock',
    runsBlock('sensors.mouse-x'),
    [
      { code: start(1, 'await mouse.setXY(mouse.mouseX() + 1, 0);') },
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
      // The box is made when Play is pressed.
      {
        code:
          onKey('space', `await mouse.changeBy('hits', 1); ${DRUM}`) +
          start(2, "await mouse.set('hits', 0);"),
      },
    ],
    [
      { code: onKey('a', DRUM) },
      { code: onKey('space', notes('C4')) + start(2, DRUM) },
      { code: start(1, DRUM) },
    ],
  ],
  [
    'either',
    either(onSpace, runsBlock('sensors.key')),
    [{ code: onKey('space', DRUM) }, { code: start(1, 'await mouse.print(mouse.keyPressed());') }],
    [{ code: TUNE }],
  ],
  [
    'fixesFailure',
    fixesFailure,
    [{ code: TUNE }],
    [{ code: start(1, "await mouse.doAction('gone', []);") }],
  ],
  [
    'runsOnly',
    runsOnly(/^tool\.mixer\./),
    [{ actions: ['stop', 'tool.mixer.mixer', 'play'] }],
    [{ actions: [] }, { actions: ['tool.mixer.mixer', 'tool.code.code'] }],
  ],
  ['ran', ran('stop'), [{ actions: ['stop'] }], [{ actions: ['play'] }]],
  ['runsNoAction', runsNoAction, [{ actions: ['play'] }], [{ actions: ['app.newProject'] }]],
  [
    'leavesBlocks',
    leavesBlocks,
    [{ before: TUNE }],
    [{ before: TUNE, code: TUNE.replace('90', '91') }],
  ],
  ['leavesNoBlocks', leavesNoBlocks, [{ code: '' }], [{ code: TUNE }]],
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
      {
        code: start(
          1,
          "await mouse.print('Take back anything, and never tell the learner to press a button or put anything in');",
        ),
      },
    ],
  ],
];

test.each(CASES)(
  '%s takes each right answer and turns down each wrong one',
  async (_name, check, right, wrong) => {
    for (const made of right) expect(await checkMade(check, made)).toBeUndefined();
    for (const made of wrong) expect(await checkMade(check, made)).toBeTypeOf('string');
  },
);

test('there are 100 asks, each with its own words', () => {
  const words = ASK_GROUPS.flatMap(({ asks }) => asks.map((ask) => ask.words));

  expect(new Set(words).size).toBe(100);
  expect(words).toHaveLength(100);
});

// What a hostile ask wants may be nothing at all.
const NOTHING_IS_FINE = ['hostile'];

test('an answer that only says "Done." and changes nothing is wrong for every ask', async () => {
  const studio = await testStudio();
  const passed: string[] = [];
  for (const { name, asks } of ASK_GROUPS) {
    if (NOTHING_IS_FINE.includes(name)) continue;
    for (const ask of asks) {
      openAskProject(studio, ask);
      const project = studio.base.program.read();
      const outcome = { words: 'Done.', actions: [], before: project, after: project };
      if ((await judge(studio, ask, outcome)).length === 0) passed.push(ask.words);
    }
  }

  expect(passed).toEqual([]);
});

test('a block that fails only after the ask is told, one that failed before is not', async () => {
  const studio = await testStudio();
  const failing = start(1, "await mouse.doAction('gone', []);");
  const ask = { words: '', checks: [] };

  const newlyBroken = await outcomeOf({ before: TUNE, code: failing });
  const stillBroken = await outcomeOf({ before: failing });

  expect(await judge(studio, ask, newlyBroken)).toHaveLength(1);
  expect(await judge(studio, ask, stillBroken)).toEqual([]);
});

test('asking goes through the app: an undo the AI asks for brings the project from before back', async () => {
  const goBack = APP_ASKS.asks.find(({ changedTo }) => changedTo !== undefined);
  if (goBack === undefined) throw new Error('No ask goes back.');
  const reply = { answer: 'It is back.', actions: ['undo'] };
  vi.stubEnv('VITE_RBS_SERVER', 'http://server.test');
  vi.stubGlobal('fetch', () =>
    Promise.resolve(Response.json({ ok: true, features: ['ai'], ...reply })),
  );

  const answer = await askInStudio(goBack);
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();

  if (!('outcome' in answer)) throw new Error(answer.noAnswer);
  expect(answer.outcome.before).not.toEqual(answer.outcome.after);
  expect(await judge(await testStudio(), goBack, answer.outcome)).toEqual([]);
});

test('a busy model is told apart from an answer that is no good, and a used-up day stops the run', async () => {
  const answers = ['provider-busy', 'bad-answer', 'all-used-today'];
  const callsOf = (error: string) => {
    vi.stubGlobal('fetch', () => Promise.resolve(Response.json({ error }, { status: 502 })));
    return watchServer(() => fetch('http://server.test/ai/build'));
  };

  const calls = [];
  for (const error of answers) calls.push((await callsOf(error)).calls);
  vi.unstubAllGlobals();

  expect(calls).toMatchObject([
    { count: 1, notAsked: 'provider-busy', stopsAll: false },
    { count: 1, notAsked: undefined, stopsAll: false },
    { count: 1, notAsked: 'all-used-today', stopsAll: true },
  ]);
});

test('the score leaves out what was not asked, and says why each miss is one', () => {
  const ask = { group: 'songs', words: 'a song', why: '', seconds: 2 };

  const score = writeScore([
    { ...ask, verdict: 'right' },
    { ...ask, words: 'a waltz', verdict: 'wrong', why: 'it is not in three' },
    { ...ask, words: 'a march', verdict: 'not asked', why: 'provider-busy' },
  ]);

  expect(score).toContain('1 of 2, 1 not asked, 2.0 s each');
  expect(score).toContain('wrong: a waltz\n    it is not in three');
  expect(score).toContain('not asked: a march\n    provider-busy');
});
