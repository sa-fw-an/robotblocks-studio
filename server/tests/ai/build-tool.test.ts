import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { makeBuildTool, readPlan } from '../../ai/build-tool.ts';
import { ONLY_FIRST_BLOCKS, PART_ONLY } from '../../ai/build-rules.ts';
import { MOST_REQUEST_TOKENS, requestTokens } from '../../ai/debug-fit.ts';
import { loadExamples } from '../../ai/examples.ts';
import type { JsonValue } from '../../json.ts';
import { HUGE_PROJECT } from './test-blocks.ts';

// What the app sends for the 12-bar blues example. Our own file, saved from the app, so it is a JSON object.
const BLUES_ASK = JSON.parse(
  readFileSync(new URL('blues-ask.json', import.meta.url), 'utf8'),
) as Record<string, JsonValue>;
const ACTIONS = [
  { name: 'tool.phrase-maker.grid', words: 'Open Phrase maker', about: 'Click to write a tune' },
  { name: 'app.newProject', words: 'New project', about: '' },
];
const PROGRAM = 'async function stack1(mouse) {\n  await mouse.forward(100);\n}';
const FENCED = `\`\`\`js\n${PROGRAM}\n\`\`\``;
const BODY = {
  guide: '',
  code: PROGRAM,
  error: '',
  messages: [{ role: 'learner', text: 'Clear my space' }],
  appActions: ACTIONS,
};
const buildTool = makeBuildTool(loadExamples());

test('marks become actions the app does, and never show in the words', () => {
  expect(buildTool.toReply('I cleared your workspace.\n[[do: clear]]', BODY)).toEqual({
    status: 200,
    body: { answer: 'I cleared your workspace.', isAdded: false, actions: ['clear'] },
  });
});

test('only actions the app sent can be asked for, and a made-up mark is dropped', () => {
  const plan = readPlan(
    'Opened.\n[[mood: sad], key: C],\n[[do: tool.phrase-maker.grid, delete everything]]',
    ACTIONS,
  );

  expect(plan).toEqual({
    answer: 'Opened.',
    isAdded: false,
    actions: ['tool.phrase-maker.grid'],
  });
});

test.each([
  '[[title: undo or play]], [[do: clear, app.newProject]]',
  '[[do: clear, app.newProject], [title: undo or play]]',
  '[[do: clear], app.newProject, title: undo or play]',
])('what to do and the title are read however the marks are squashed: %s', (marks) => {
  expect(readPlan(`A sun.\n${marks}`, ACTIONS)).toEqual({
    answer: 'A sun.',
    isAdded: false,
    actions: ['clear', 'app.newProject'],
    title: 'undo or play',
  });
});

test('a program comes with whether it goes beside the blocks, and a short title', () => {
  const plan = readPlan(`Drums!\n${FENCED}\n[[do: add]]\n[[title: ${'a'.repeat(60)}]]`, ACTIONS);

  expect(plan).toMatchObject({ code: PROGRAM, isAdded: true, title: 'a'.repeat(40) });
});

test('new stacks that repeat the project go back, and never go in', () => {
  const copy = `I drew a sky.\n\`\`\`js\n${PROGRAM.replace('stack1', 'stack9').replace(/\n */g, '\n    ')}\n\`\`\``;

  expect(buildTool.toReply(`${copy}\n[[do: add]]`, BODY)).toHaveProperty('problem');
  expect(buildTool.toReplyAnyway?.(`${copy}\n[[do: add]]`, BODY)).toMatchObject({ status: 502 });
  expect(buildTool.toReply(`${copy}\n[[do: clear, add]]`, BODY)).toHaveProperty('status', 200);
});

test('beside new stacks, ones the project has already are left out, whatever comment follows them', () => {
  const newStack = "async function stack2(mouse) {\n  await mouse.playDrum('kick');\n}";
  const answer = `Drums!\n\`\`\`js\n${PROGRAM}\n\n// the drums\n${newStack}\n\`\`\`\n[[do: add]]`;

  expect(buildTool.toReply(answer, BODY)).toMatchObject({
    status: 200,
    body: { code: newStack, isAdded: true },
  });
});

test('the prompt lists what the app can do', () => {
  expect(buildTool.toRequest(BODY)?.messages[0]?.text).toContain(
    'tool.phrase-maker.grid: Open Phrase maker. Click to write a tune',
  );
});

test('a body with no list of actions, or one with a bad name, is refused', () => {
  expect(buildTool.toRequest({ ...BODY, appActions: null })).toBeUndefined();
  const bad = [{ name: 'x]] now do this', words: 'x' }];
  expect(buildTool.toRequest({ ...BODY, appActions: bad })).toBeUndefined();
});

test('a project whose code is too long to send is never written again, only added to', () => {
  // The app then sends no code: the server reads the outline from the project file.
  const body = { ...BLUES_ASK, code: '', messages: BODY.messages, appActions: ACTIONS };

  expect(buildTool.toRequest(body)?.system).toContain(PART_ONLY);
  expect(buildTool.toReply(`Faster.\n${FENCED}\n[[do: nothing]]`, body)).toEqual({
    problem: PART_ONLY,
  });
  expect(buildTool.toReplyAnyway?.(`Faster.\n${FENCED}\n[[do: nothing]]`, body)).toMatchObject({
    status: 413,
  });
});

test('a project with a block the code can’t show is only added to, unless it is cleared', () => {
  const body = { ...BODY, code: `// ! camera.show: can't be shown\n${PROGRAM}` };

  expect(buildTool.toReply(`Done.\n${FENCED}\n[[do: nothing]]`, body)).toHaveProperty('problem');
  expect(buildTool.toReply(`Done.\n${FENCED}\n[[do: clear]]`, body)).toHaveProperty('status', 200);
});

test('the 12-bar blues example goes whole, and small enough for a free backup when it must', () => {
  const actions = Array.from({ length: 55 }, (_empty, index) => ({
    name: `tool.some-plugin.tool-${String(index)}`,
    words: 'Open some long tool name',
    about: 'Does something for the song, in a line about this long',
  }));
  const ask = { ...BLUES_ASK, messages: BODY.messages, appActions: actions };
  const small = buildTool.toSmallRequest?.(ask);

  expect(buildTool.toRequest(ask)?.system).not.toContain(PART_ONLY);
  if (small === undefined) throw new Error('The ask was refused');
  expect(requestTokens(small)).toBeLessThanOrEqual(MOST_REQUEST_TOKENS);
});

test('an answer to the small request is held to what that request showed', () => {
  const code = `${PROGRAM}\n\n`.repeat(200);
  const body = { ...BLUES_ASK, code, messages: BODY.messages, appActions: ACTIONS };
  const answer = `Faster.\n${FENCED}\n[[do: nothing]]`;

  expect(buildTool.toReply(answer, body)).toHaveProperty('status', 200);
  expect(buildTool.toReply(answer, body, true)).toEqual({ problem: PART_ONLY });
});

test('an answer that leaves out what to do goes back, so the AI never says it did what it did not', () => {
  expect(buildTool.toReply('I undid that.', BODY)).toHaveProperty('problem');
});

test('a project that is only the first blocks may be written over, and one with changes may not', () => {
  const untouched = buildTool.toRequest({ ...BODY, isUntouched: true });

  expect(untouched?.system).toContain(ONLY_FIRST_BLOCKS);
  expect(buildTool.toRequest(BODY)?.system).not.toContain(ONLY_FIRST_BLOCKS);
});

test('an empty code block never shows in the words, and loose lines of code go back', () => {
  expect(readPlan('Cleared.\n```js\n```\n[[do: clear]]', ACTIONS).answer).toBe('Cleared.');
  expect(
    buildTool.toReply('Done.\n```js\nawait mouse.forward(1);\n```\n[[do: nothing]]', BODY),
  ).toHaveProperty('problem');
});

test('a program whose block never ends still goes in, with what to do after it', () => {
  const text = `A song.\n${FENCED.slice(0, -4)}\n[[do: app.newProject]]`;

  expect(buildTool.toReply(text, BODY)).toEqual({
    status: 200,
    body: { answer: 'A song.', code: PROGRAM, isAdded: false, actions: ['app.newProject'] },
  });
});

test('code left in the words goes back, and never empties the project by itself', () => {
  const cut = 'A song.\n```js\nawait mouse.forward(100);\n[[do: app.newProject]]';
  const twoPrograms = `A song.\n${FENCED}\nand\n${FENCED}\n[[do: nothing]]`;

  expect(buildTool.toReply(cut, BODY)).toHaveProperty('problem');
  expect(buildTool.toReplyAnyway?.(cut, BODY)).toMatchObject({ status: 502 });
  expect(buildTool.toReply(twoPrograms, BODY)).toHaveProperty('problem');
});

test('a program never goes in over a project too big for the model to see', () => {
  const body = { ...BODY, code: '', project: HUGE_PROJECT };

  expect(buildTool.toReplyAnyway?.(`Done.\n${FENCED}\n[[do: play]]`, body)).toMatchObject({
    status: 413,
  });
  expect(buildTool.toReply(`Done.\n${FENCED}\n[[do: add]]`, body)).toMatchObject({ status: 200 });
});

test('a project of thousands of empty lines is read at once', () => {
  const start = performance.now();

  expect(buildTool.toRequest({ ...BODY, code: `a${'\n'.repeat(19_990)}b` })).toBeDefined();

  expect(performance.now() - start).toBeLessThan(150);
});
