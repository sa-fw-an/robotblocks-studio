import { expect, test } from 'vitest';
import { replaceStacksStep } from '../code-step';
import { makeProject } from './make-project';

const OLD = makeProject({ code1: { name: 'turtle.clear' }, b2: { name: 'turtle.pen-up' } }, [
  'code1',
  'b2',
]);

const PEN_DOWN = { name: 'turtle.pen-down', line: 2, slots: {}, inside: {} };

test('the step removes every old stack and block, last stack first', () => {
  const step = replaceStacksStep(OLD, [], 'label');

  expect(step.changes).toEqual([
    { kind: 'removeStack', index: 1, stack: OLD.stacks[1] },
    { kind: 'removeStack', index: 0, stack: OLD.stacks[0] },
    { kind: 'removeBlock', id: 'code1', block: OLD.blocks.code1 },
    { kind: 'removeBlock', id: 'b2', block: OLD.blocks.b2 },
  ]);
});

test('a new stack takes the place of the old stack with its number, with an id not used before', () => {
  const step = replaceStacksStep(OLD, [[PEN_DOWN]], 'label');

  expect(step.changes.slice(4)).toEqual([
    { kind: 'addBlock', id: 'code2', block: { name: 'turtle.pen-down' } },
    { kind: 'addStack', index: 0, stack: { top: 'code2', x: 40, y: 40 } },
  ]);
  expect(step.focus).toEqual(['code2']);
});

test('a stack more than the old project had goes to the right of the others', () => {
  const step = replaceStacksStep(OLD, [[PEN_DOWN], [PEN_DOWN], [PEN_DOWN]], 'label');

  const places = step.changes.flatMap((change) =>
    change.kind === 'addStack' ? [[change.stack.x, change.stack.y]] : [],
  );
  expect(places).toEqual([
    [40, 40],
    [340, 40],
    [660, 40],
  ]);
});

test('blocks in a mouth and plugged into a slot get their own ids and links', () => {
  const repeat = {
    name: 'logic.repeat',
    line: 2,
    slots: { times: { block: { name: 'logic.random', line: 2, slots: {}, inside: {} } } },
    inside: { do: [PEN_DOWN, PEN_DOWN] },
  };

  const added = replaceStacksStep(makeProject({}, []), [[repeat]], 'label').changes;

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
