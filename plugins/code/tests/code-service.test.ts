import { makeBaseStandIns } from '@rbs/kernel';
import type { EditStep, Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { startWithBase } from '../../../base/kernel/tests/test-plugins';
import contents from '../main';
import info from '../plugin';
import type { CodeService } from '../services';
import { makeProject } from './make-project';
import { TEST_PLUGINS } from './test-blocks';

const TWO_STACKS = makeProject({ b1: { name: 'turtle.clear' }, b2: { name: 'turtle.pen-up' } }, [
  'b1',
  'b2',
]);
const SQUARE = [
  'async function stack1(mouse) {',
  '  for (let i = 0; i < 4; i++) {',
  '    await mouse.forward(50);',
  '  }',
  '}',
].join('\n');

// The code service of a code plugin started beside the test blocks, on this project.
async function codeService(
  project: Project,
  applied: EditStep[] = [],
  words: Record<string, string> = {},
): Promise<CodeService> {
  const base = makeBaseStandIns();
  base.findText = (key) => words[key] ?? key;
  base.program = { ...base.program, read: () => project, apply: (step) => applied.push(step) };
  const kernel = await startWithBase(
    [{ info, load: () => Promise.resolve(contents) }, ...TEST_PLUGINS],
    [info.name, ...TEST_PLUGINS.map((plugin) => plugin.info.name)],
    base,
  );
  return kernel.apiFor(info.name).services.get<CodeService>('code');
}

test("the guide lists each plugin's calls and values with their slots, defaults and mouths", async () => {
  const code = await codeService(TWO_STACKS);

  const guide = code.guide().split('\n');

  expect(guide).toContain('## music');
  expect(guide).toContain(
    "calls: playNote(value='1/4', {do}) playPitch(pitch={ name: 'sol', octave: 4 })",
  );
  expect(guide.join('\n')).toContain('arc(angle, radius)');
  expect(guide).toContain('values: x()');
});

test('the guide sets apart the blocks that are each a stack of their own', async () => {
  const code = await codeService(TWO_STACKS);

  expect(code.guide()).toMatch(/^each the only block of its own stack: start\(.*action\(/m);
});

test('the guide leaves out plain JavaScript forms and signs, which the model is told apart', async () => {
  const code = await codeService(TWO_STACKS);

  expect(code.guide()).not.toMatch(/repeat|plus\(/);
});

test('each block is listed with its own words, how it fits and how it is written', async () => {
  const code = await codeService(TWO_STACKS, [], {
    'music.title': 'Music',
    'music.description': 'Notes and tunes.',
    'music.palettes.test': 'Rhythm',
    'music.note.label': 'note',
    'music.note.slots.value': 'note value',
    'music.note.help': 'Plays the blocks inside.',
    'music.note.searchWords': 'play, sound',
  });

  const music = code.listPlugins().find(({ name }) => name === 'music');

  expect(music).toMatchObject({ title: 'Music', description: 'Notes and tunes.' });
  expect(music?.blocks.find(({ name }) => name === 'music.note')).toEqual({
    name: 'music.note',
    label: 'note',
    palette: 'Rhythm',
    shape: 'holder',
    trigger: '',
    slots: [{ name: 'value', label: 'note value' }],
    mouths: [{ name: 'do', label: 'do' }],
    help: 'Plays the blocks inside.',
    searchWords: 'play, sound',
    inside: '',
    code: "playNote(value='1/4', {do})",
  });
});

test('write gives the open project as code, a function a stack', async () => {
  const code = await codeService(TWO_STACKS);

  expect(code.write()).toContain('async function stack2(mouse) {\n  await mouse.penUp();\n}');
});

test('findProblem gives the words and line of a problem, and nothing for code that reads', async () => {
  const code = await codeService(TWO_STACKS);

  expect(code.findProblem(SQUARE)).toBeUndefined();
  expect(code.findProblem('async function stack1(mouse) {\n  await mouse.fly(3);\n}')).toBe(
    'code.problems.unknownMethod',
  );
});

test('put replace takes every old stack away and puts the new one in its place, in one step', async () => {
  const applied: EditStep[] = [];
  const code = await codeService(TWO_STACKS, applied);

  expect(code.put(SQUARE, 'replace')).toBeUndefined();

  const kinds = applied[0]?.changes.map((change) => change.kind);
  expect(applied).toHaveLength(1);
  expect(kinds?.filter((kind) => kind === 'removeStack')).toHaveLength(2);
  expect(applied[0]?.changes.at(-1)).toMatchObject({
    kind: 'addStack',
    index: 0,
    stack: { x: 40, y: 40 },
  });
});

test('put replace keeps the top block of a stack that is only changed, so its Mute and Solo stay', async () => {
  const applied: EditStep[] = [];
  const code = await codeService(TWO_STACKS, applied);

  code.put('async function stack2(mouse) {\n  mouse.penUp();\n  mouse.clear();\n}', 'replace');

  expect(applied[0]?.focus).toEqual(['b2']);
  expect(applied[0]?.changes.at(-1)).toMatchObject({ kind: 'addStack', stack: { x: 340, y: 40 } });
});

test('put add keeps the old stacks and puts the new one to their right', async () => {
  const applied: EditStep[] = [];
  const code = await codeService(TWO_STACKS, applied);

  code.put(SQUARE, 'add');

  const kinds = applied[0]?.changes.map((change) => change.kind);
  expect(kinds).not.toContain('removeStack');
  expect(applied[0]?.changes.at(-1)).toMatchObject({
    kind: 'addStack',
    index: 2,
    stack: { x: 340 + 320 },
  });
});

test('put with a problem changes nothing and gives its words', async () => {
  const applied: EditStep[] = [];
  const code = await codeService(TWO_STACKS, applied);

  expect(code.put('mouse.fly(', 'replace')).toBeDefined();
  expect(applied).toEqual([]);
});

test('tryOut gives the project as it would be, and changes nothing', async () => {
  const applied: EditStep[] = [];
  const code = await codeService(TWO_STACKS, applied);

  expect(code.tryOut(SQUARE, 'replace')?.stacks).toHaveLength(1);
  const added = code.tryOut(SQUARE, 'add');
  expect(added?.stacks).toHaveLength(3);
  expect(Object.values(added?.blocks ?? {}).map((block) => block.name)).toContain('turtle.pen-up');
  expect(code.tryOut('mouse.fly(', 'add')).toBeUndefined();
  expect(applied).toEqual([]);
});
