import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { EditStep } from '@rbs/plugin-api';
import { replaceStacksStep } from '../code-step';
import type { ReadBlock, ReadStack } from '../read-block';
import { makeProject } from './make-project';

// New ids get no random letters here, so the tests know them.
beforeEach(() => {
  vi.spyOn(crypto, 'getRandomValues').mockReturnValue(new Uint8Array());
});

afterEach(() => {
  vi.restoreAllMocks();
});

const OLD = makeProject({ code1: { name: 'turtle.clear' }, b2: { name: 'turtle.pen-up' } }, [
  'code1',
  'b2',
]);

const TOPS = ['code1', 'b2'];

const PEN_DOWN = { name: 'turtle.pen-down', line: 2, slots: {}, inside: {} };
const CLEAR = { ...PEN_DOWN, name: 'turtle.clear' };
const PEN_UP = { ...PEN_DOWN, name: 'turtle.pen-up' };

function stack(name: string, blocks: ReadBlock[] = [PEN_DOWN]): ReadStack {
  return { name, blocks };
}

function placesOf(step: EditStep): number[][] {
  return step.changes.flatMap((change) =>
    change.kind === 'addStack' ? [[change.stack.x, change.stack.y]] : [],
  );
}

test('the step removes every old stack and block, last stack first', () => {
  const step = replaceStacksStep(OLD, [], TOPS, 'label');

  expect(step.changes).toEqual([
    { kind: 'removeStack', index: 1, stack: OLD.stacks[1] },
    { kind: 'removeStack', index: 0, stack: OLD.stacks[0] },
    { kind: 'removeBlock', id: 'code1', block: OLD.blocks.code1 },
    { kind: 'removeBlock', id: 'b2', block: OLD.blocks.b2 },
  ]);
});

test('a new stack takes the place and the top id of the old stack it is named after', () => {
  const step = replaceStacksStep(OLD, [stack('stack1', [CLEAR])], TOPS, 'label');

  expect(step.changes.slice(4)).toEqual([
    { kind: 'addBlock', id: 'code1', block: { name: 'turtle.clear' } },
    { kind: 'addStack', index: 0, stack: { top: 'code1', x: 40, y: 40 } },
  ]);
});

test('a top of a different kind than the old top gets a new id, so the old top data stays behind', () => {
  const step = replaceStacksStep(OLD, [stack('stack1')], TOPS, 'label');

  expect(step.focus).toEqual(['code2']);
});

test('only a stack named after an old one keeps its id; any other gets an id not used before', () => {
  const step = replaceStacksStep(OLD, [stack('stack2', [PEN_UP]), stack('square')], TOPS, 'label');

  expect(step.focus).toEqual(['b2', 'code2']);
});

test('stacks keep their places by name when their functions change order', () => {
  const step = replaceStacksStep(OLD, [stack('stack2'), stack('stack1')], TOPS, 'label');

  expect(placesOf(step)).toEqual([
    [340, 40],
    [40, 40],
  ]);
});

test('a stack with a new name, or a name used twice, goes to the right of the old stacks', () => {
  const step = replaceStacksStep(
    OLD,
    [stack('stack1'), stack('stack1'), stack('square')],
    TOPS,
    'label',
  );

  expect(placesOf(step)).toEqual([
    [40, 40],
    [660, 40],
    [980, 40],
  ]);
});

test('a folded block stays folded', () => {
  const folded = { ...PEN_DOWN, name: 'logic.forever', collapsed: true as const };

  const step = replaceStacksStep(makeProject({}, []), [stack('stack1', [folded])], [], 'label');

  expect(step.changes[0]).toEqual({
    kind: 'addBlock',
    id: 'code1',
    block: { name: 'logic.forever', collapsed: true },
  });
});

test('blocks in a mouth and plugged into a slot get their own ids and links', () => {
  const repeat = {
    name: 'logic.repeat',
    line: 2,
    slots: { times: { block: { name: 'logic.random', line: 2, slots: {}, inside: {} } } },
    inside: { do: [PEN_DOWN, PEN_DOWN] },
  };

  const added = replaceStacksStep(
    makeProject({}, []),
    [stack('stack1', [repeat])],
    [],
    'label',
  ).changes;

  expect(added).toEqual([
    { kind: 'addBlock', id: 'code2', block: { name: 'logic.random' } },
    { kind: 'addBlock', id: 'code3', block: { name: 'turtle.pen-down' } },
    { kind: 'addBlock', id: 'code4', block: { name: 'turtle.pen-down', next: 'code3' } },
    {
      kind: 'addBlock',
      id: 'code1',
      block: {
        name: 'logic.repeat',
        slots: { times: { block: 'code2' } },
        inside: { do: 'code4' },
      },
    },
    { kind: 'addStack', index: 0, stack: { top: 'code1', x: 40, y: 40 } },
  ]);
});
