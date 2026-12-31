import { defineBlock } from '@rbs/plugin-api';
import type { ProjectBlock } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { runHeadless } from '../src/index';
import type { HeadlessResult } from '../src/index';
import { makeProject, makeRunParts } from './test-program';

const slotBlocks = [
  defineBlock({
    name: 'showNumber',
    palette: 'slots',
    shape: 'command',
    slots: { value: { type: 'number', default: 0, rules: { min: 0, max: 10, whole: true } } },
    run(ctx, { value }) {
      ctx.send('slots.shown', value);
    },
  }),
  defineBlock({
    name: 'showAboveZero',
    palette: 'slots',
    shape: 'command',
    slots: { value: { type: 'number', default: 1, rules: { more: 0 } } },
    run: () => undefined,
  }),
  defineBlock({
    name: 'showOneOrTwo',
    palette: 'slots',
    shape: 'command',
    slots: { value: { type: 'number', default: 1, rules: { allowed: [1, 2] } } },
    run: () => undefined,
  }),
  defineBlock({
    name: 'showWords',
    palette: 'slots',
    shape: 'command',
    slots: { value: { type: 'text', default: 'hi', rules: { notEmpty: true } } },
    run: () => undefined,
  }),
  defineBlock({
    name: 'made',
    palette: 'slots',
    shape: 'value',
    gives: 'anything',
    slots: {
      kind: { type: 'dropdown', default: 'number', options: ['number', 'fraction', 'yes'] },
    },
    run(_ctx, { kind }) {
      if (kind === 'fraction') return { top: 1, bottom: 3 };
      return kind === 'yes' ? true : 0.5;
    },
  }),
  defineBlock({
    name: 'showFixed',
    palette: 'slots',
    shape: 'command',
    slots: {
      value: { type: 'number', default: 0, rules: { min: 0, max: 10 }, whenBroken: 'fix' },
    },
    run(ctx, { value }) {
      ctx.send('slots.shown', value);
    },
  }),
  defineBlock({
    name: 'showFraction',
    palette: 'slots',
    shape: 'command',
    slots: { value: { type: 'fraction', default: '1/4' } },
    run(ctx, { value }) {
      ctx.send('slots.shown', value);
    },
  }),
  defineBlock({
    name: 'showText',
    palette: 'slots',
    shape: 'command',
    slots: { value: { type: 'text', default: '' } },
    run(ctx, { value }) {
      ctx.send('slots.shown', value);
    },
  }),
  defineBlock({
    name: 'showList',
    palette: 'slots',
    shape: 'command',
    slots: { values: { type: 'number', default: 0, many: { min: 1, max: 5, count: 2 } } },
    run(ctx, { values }) {
      ctx.send('slots.shown', values);
    },
  }),
  defineBlock({
    name: 'fold',
    palette: 'slots',
    shape: 'command',
    slots: { times: { type: 'number', default: 1, rules: { whole: true, max: 4 } } },
    run(_ctx, { times }) {
      if (!Number.isInteger(times)) throw new Error('half a fold');
    },
  }),
  defineBlock({
    name: 'endless',
    palette: 'slots',
    shape: 'value',
    gives: 'number',
    run: () => Number.POSITIVE_INFINITY,
  }),
  defineBlock({
    name: 'askTwice',
    palette: 'slots',
    shape: 'command',
    slots: {
      first: { type: 'anything', default: '' },
      later: { type: 'anything', default: '', lazy: true },
    },
    *run(ctx, slots) {
      ctx.send('slots.shown', Object.keys(slots));
      ctx.send('slots.shown', yield* ctx.value('later'));
      ctx.send('slots.shown', yield* ctx.value('later'));
    },
  }),
];

function runBlock(
  block: ProjectBlock,
  extra: Record<string, ProjectBlock> = {},
): Promise<HeadlessResult> {
  const project = makeProject(
    { s1: { name: 'test.start', inside: { do: 'b1' } }, b1: block, ...extra },
    ['s1'],
  );
  const parts = makeRunParts(project, [
    { name: 'slots', contents: { blocks: slotBlocks, messages: ['shown'] } },
  ]);
  return runHeadless(parts, { seed: 1 });
}

function shown(result: HeadlessResult): unknown[] {
  return result.messages
    .filter((message) => message.name === 'slots.shown')
    .map((message) => message.data);
}

const pluggedText = (text: string): Record<string, ProjectBlock> => ({
  v1: { name: 'test.text', slots: { value: text } },
});

test('a plugged text that reads as a number fills a number slot', async () => {
  const result = await runBlock(
    { name: 'slots.showNumber', slots: { value: { block: 'v1' } } },
    pluggedText('3'),
  );

  expect(shown(result)).toEqual([3]);
});

test('a plugged block with an extra field runs, as the open check keeps it as a link', async () => {
  const result = await runBlock(
    { name: 'slots.showNumber', slots: { value: { block: 'v1', extra: true } } },
    pluggedText('3'),
  );

  expect(shown(result)).toEqual([3]);
});

test('a plugged text that is not a number fails the block it is plugged into', async () => {
  const result = await runBlock(
    { name: 'slots.showNumber', slots: { value: { block: 'v1' } } },
    pluggedText('cat'),
  );

  expect(result.errors).toMatchObject([
    { data: { block: 'b1', code: 'needsNumber', params: { value: 'cat' } } },
  ]);
});

test('a plugged endless number fails in a number slot', async () => {
  const result = await runBlock(
    { name: 'slots.showNumber', slots: { value: { block: 'v1' } } },
    { v1: { name: 'slots.endless' } },
  );

  expect(result.errors).toMatchObject([{ data: { block: 'b1', code: 'needsNumber' } }]);
});

test('a plugged endless number fails in a fraction slot', async () => {
  const result = await runBlock(
    { name: 'slots.showFraction', slots: { value: { block: 'v1' } } },
    { v1: { name: 'slots.endless' } },
  );

  expect(result.errors).toMatchObject([{ data: { block: 'b1', code: 'needsNumber' } }]);
});

test.each([
  ['showNumber', '2.5', 'needsWhole', 2.5],
  ['showNumber', '-1', 'tooSmall', -1],
  ['showNumber', '11', 'tooBig', 11],
  ['showAboveZero', '0', 'tooSmall', 0],
  ['showOneOrTwo', '3', 'notAllowed', 3],
  ['showWords', '', 'empty', ''],
])('a block %s with %j plugged in fails as %s', async (name, text, code, value) => {
  const result = await runBlock(
    { name: `slots.${name}`, slots: { value: { block: 'v1' } } },
    pluggedText(text),
  );

  expect(result.errors).toMatchObject([{ data: { block: 'b1', code, params: { value } } }]);
});

test("a slot set to 'fix' clamps a plugged value to its limits", async () => {
  const result = await runBlock(
    { name: 'slots.showFixed', slots: { value: { block: 'v1' } } },
    pluggedText('42'),
  );

  expect(shown(result)).toEqual([10]);
});

test('a fraction slot keeps a saved fraction exact', async () => {
  const result = await runBlock({ name: 'slots.showFraction', slots: { value: '1/3' } });

  expect(shown(result)).toEqual([{ top: 1, bottom: 3 }]);
});

test('a fraction slot makes a saved number a fraction when one equals it exactly', async () => {
  const result = await runBlock({ name: 'slots.showFraction', slots: { value: 0.75 } });

  expect(shown(result)).toEqual([{ top: 3, bottom: 4 }]);
});

test('a fraction slot keeps an irrational number as a plain number, with every digit', async () => {
  const result = await runBlock({ name: 'slots.showFraction', slots: { value: Math.SQRT2 } });

  expect(shown(result)).toEqual([Math.SQRT2]);
});

test('a number slot turns a plugged fraction into a number', async () => {
  const result = await runBlock(
    { name: 'slots.showFixed', slots: { value: { block: 'v1' } } },
    { v1: { name: 'test.text', slots: { value: '1/4' } } },
  );

  expect(shown(result)).toEqual([0.25]);
});

test.each([
  ['number', '0.5'],
  ['fraction', '1/3'],
  ['yes', 'yes'],
])('a text slot shows a plugged %s as %j', async (kind, text) => {
  const result = await runBlock(
    { name: 'slots.showText', slots: { value: { block: 'v1' } } },
    { v1: { name: 'slots.made', slots: { kind } } },
  );

  expect(shown(result)).toEqual([text]);
});

test('a slot that grows gives the block a list, with plugged values worked out', async () => {
  const result = await runBlock(
    { name: 'slots.showList', slots: { values: [1, { block: 'v1' }, 3] } },
    pluggedText('2'),
  );

  expect(shown(result)).toEqual([[1, 2, 3]]);
});

test('a lazy slot is left out before run, and worked out each time the block asks', async () => {
  const result = await runBlock(
    { name: 'slots.askTwice', slots: { first: 'now', later: { block: 'v1' } } },
    { v1: { name: 'test.random' } },
  );
  const [keys, firstAsk, secondAsk] = shown(result);

  expect(keys).toEqual(['first']);
  expect(firstAsk).not.toBe(secondAsk);
});

test('an empty slot fails its block with the empty code', async () => {
  const result = await runBlock({ name: 'slots.showNumber', slots: { value: null } });

  expect(shown(result)).toEqual([]);
  expect(result.errors).toMatchObject([{ data: { block: 'b1', code: 'empty' } }]);
});

test('an empty item of a slot that grows fails its block', async () => {
  const result = await runBlock({ name: 'slots.showList', slots: { values: [1, null] } });

  expect(result.errors).toMatchObject([{ data: { block: 'b1', code: 'empty' } }]);
});

test('an empty lazy slot fails its block, even though its run has not asked for it', async () => {
  const result = await runBlock({ name: 'slots.askTwice', slots: { first: 'now', later: null } });

  expect(shown(result)).toEqual([]);
  expect(result.errors).toMatchObject([{ data: { block: 'b1', code: 'empty' } }]);
});

test('an empty slot of a plugged block fails that plugged block', async () => {
  const result = await runBlock(
    { name: 'slots.showText', slots: { value: { block: 'v1' } } },
    { v1: { name: 'test.text', slots: { value: null } } },
  );

  expect(result.errors).toMatchObject([{ data: { block: 'v1', code: 'empty' } }]);
});

test('a growing slot with nothing saved yet runs with its default values', async () => {
  const result = await runBlock({ name: 'slots.showList' });

  expect(result.errors).toEqual([]);
  expect(shown(result)).toEqual([[0, 0]]);
});

test('a block that crashes on a saved value outside its rules says what the value must be', async () => {
  const result = await runBlock({ name: 'slots.fold', slots: { times: 0.5 } });

  expect(result.errors).toMatchObject([{ data: { code: 'needsWhole', params: { value: 0.5 } } }]);
});
