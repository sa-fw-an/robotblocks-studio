import { expect, test } from 'vitest';
import { FakeFailure } from '../../../base/kernel/tests/run-block';
import connectBlock from '../blocks/connect-block';
import deleteBlock from '../blocks/delete-block';
import makeBlock from '../blocks/make-block';
import moveBlock from '../blocks/move-block';
import runBlockBlock from '../blocks/run-block';
import { makeFakeWorld, runBlock } from './fake-ctx';

const START_WITH_NOTE = {
  s1: { name: 'logic.start', inside: { do: 'n1' } },
  n1: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'p1' }, next: 'w1' },
  p1: { name: 'music.pitch' },
  w1: { name: 'logic.wait' },
  loose: { name: 'music.rest' },
};

const PRINT_A_SUM = {
  print: { name: 'logic.print', slots: { value: { block: 'sum' } } },
  sum: { name: 'logic.plus', slots: { left: { block: 'x' }, right: 2 } },
  x: { name: 'turtle.x' },
};

test('make block makes a note, with its pitch inside, in one edit step, and gives back its id', () => {
  const world = makeFakeWorld({ s1: { name: 'logic.start' } }, ['s1']);

  const id = runBlock(makeBlock, world, { name: 'note', inputs: ['mi', 5, 8] });

  expect(id).toBe('made1');
  expect(world.applied).toHaveLength(1);
  expect(world.applied[0]?.changes).toEqual([
    {
      kind: 'addBlock',
      id: 'madeinside1',
      block: { name: 'music.pitch', slots: { pitch: { name: 'mi', octave: 5 } } },
    },
    {
      kind: 'addBlock',
      id: 'made1',
      block: { name: 'music.note', slots: { value: '1/8' }, inside: { do: 'madeinside1' } },
    },
    { kind: 'addStack', index: 1, stack: { top: 'made1', x: 500, y: 60 } },
  ]);
});

test('make block fills a note from what is missing: sol 4, a 1/4 note', () => {
  const world = makeFakeWorld();

  runBlock(makeBlock, world, { name: 'note', inputs: [] });

  expect(world.applied[0]?.changes[0]).toMatchObject({
    block: { slots: { pitch: { name: 'sol', octave: 4 } } },
  });
});

test('make block makes any block by its full name, and waits a moment', () => {
  const world = makeFakeWorld();

  runBlock(makeBlock, world, { name: 'turtle.forward', inputs: [] });

  expect(world.applied[0]?.changes[0]).toEqual({
    kind: 'addBlock',
    id: 'made1',
    block: { name: 'turtle.forward' },
  });
  expect(world.now).toBe(1);
});

test('make block also knows the short names tempo, silence and start', () => {
  const world = makeFakeWorld();
  runBlock(makeBlock, world, { name: 'tempo', inputs: [120, 8] });
  runBlock(makeBlock, world, { name: 'silence', inputs: [] });
  runBlock(makeBlock, world, { name: 'start', inputs: [] });
  expect(world.applied.map((step) => step.changes[0])).toMatchObject([
    { block: { name: 'music.set-tempo', slots: { bpm: 120, 'beat-value': '1/8' } } },
    { block: { name: 'music.rest' } },
    { block: { name: 'logic.start' } },
  ]);
});

test('make block fails kindly for a name it does not know', () => {
  expect(() => runBlock(makeBlock, makeFakeWorld(), { name: 'banana', inputs: [] })).toThrow(
    new FakeFailure('unknownBlock'),
  );
});

test('connect blocks hangs a loose stack below a block', () => {
  const world = makeFakeWorld(START_WITH_NOTE, ['s1', 'loose']);

  runBlock(connectBlock, world, { parent: 'w1', place: 'next', child: 'loose' });

  expect(world.applied[0]?.changes).toEqual([
    { kind: 'removeStack', index: 1, stack: { top: 'loose', x: 100, y: 120 } },
    { kind: 'setLink', parent: 'w1', place: { kind: 'next' }, after: 'loose' },
  ]);
});

test('connect blocks fails kindly when the place is taken the child is not loose, or it would hold itself', () => {
  const world = makeFakeWorld(START_WITH_NOTE, ['s1', 'loose']);

  expect(() =>
    runBlock(connectBlock, world, { parent: 'n1', place: 'next', child: 'loose' }),
  ).toThrow(new FakeFailure('placeTaken'));
  expect(() =>
    runBlock(connectBlock, world, { parent: 'loose', place: 'next', child: 'w1' }),
  ).toThrow(new FakeFailure('notLoose'));
  expect(() =>
    runBlock(connectBlock, world, { parent: 'loose', place: 'do', child: 'loose' }),
  ).toThrow(new FakeFailure('insideItself'));
});

test('run block runs a block, with the blocks below it, inside this thread, and a start block as its own', () => {
  const world = makeFakeWorld(START_WITH_NOTE, ['s1', 'loose']);
  runBlock(runBlockBlock, world, { block: 'loose' });
  expect([world.stackRuns, world.started]).toEqual([['loose'], []]);
  runBlock(runBlockBlock, world, { block: 's1' });
  expect([world.stackRuns, world.started]).toEqual([['loose'], ['s1']]);
});

test('run block fails kindly for an id or name no block has', () => {
  expect(() => runBlock(runBlockBlock, makeFakeWorld(), { block: 'gone' })).toThrow(
    new FakeFailure('noBlockNamed'),
  );
});

test('run block finds an action by its name, before a block called the same', () => {
  const world = makeFakeWorld(START_WITH_NOTE, ['s1', 'loose']);
  world.actions = [{ id: 'a1', slots: { name: 'Note' } }];

  runBlock(runBlockBlock, world, { block: 'note' });

  expect(world.stackRuns).toEqual(['a1']);
});

test.each(['turtle.pen-up', 'pen-up', 'Pen up'])(
  'run block finds the first block called %s, reading down the stacks',
  (name) => {
    const world = makeFakeWorld(
      {
        late: { name: 'turtle.pen-up' },
        s1: { name: 'logic.start', inside: { do: 'r1' }, next: 'late' },
        r1: { name: 'logic.repeat', inside: { do: 'first' } },
        first: { name: 'turtle.pen-up' },
      },
      ['s1'],
    );

    world.actions = [{ id: 'a1', slots: { name: 'Another action' } }];
    runBlock(runBlockBlock, world, { block: name });

    expect(world.stackRuns).toEqual(['first']);
  },
);

test('move block moves a loose stack in the workspace', () => {
  const world = makeFakeWorld(START_WITH_NOTE, ['s1', 'loose']);

  runBlock(moveBlock, world, { block: 'loose', x: 7, y: 8 });

  expect(world.applied[0]?.changes).toEqual([
    { kind: 'moveStack', top: 'loose', before: { x: 100, y: 120 }, after: { x: 7, y: 8 } },
  ]);
});

test('move block takes a block out of its place, with the blocks below it, as a stack of its own', () => {
  const world = makeFakeWorld(START_WITH_NOTE, ['s1', 'loose']);

  runBlock(moveBlock, world, { block: 'n1', x: 7, y: 8 });

  expect(world.applied[0]?.changes).toEqual([
    { kind: 'setLink', parent: 's1', place: { kind: 'mouth', mouth: 'do' }, before: 'n1' },
    { kind: 'addStack', index: 2, stack: { top: 'n1', x: 7, y: 8 } },
  ]);
});

test('move block takes a value block out of its slot, which is left empty', () => {
  const world = makeFakeWorld(PRINT_A_SUM, ['print']);

  runBlock(moveBlock, world, { block: 'sum', x: 7, y: 8 });

  expect(world.applied[0]?.changes).toEqual([
    { kind: 'setSlot', id: 'print', slot: 'value', before: { block: 'sum' }, after: null },
    { kind: 'addStack', index: 1, stack: { top: 'sum', x: 7, y: 8 } },
  ]);
});

test('delete block takes a value block out of its slot, with what is plugged into it', () => {
  const world = makeFakeWorld(PRINT_A_SUM, ['print']);

  runBlock(deleteBlock, world, { block: 'sum' });

  expect(world.applied[0]?.changes).toEqual([
    { kind: 'setSlot', id: 'print', slot: 'value', before: { block: 'sum' }, after: null },
    { kind: 'removeBlock', id: 'sum', block: PRINT_A_SUM.sum },
    { kind: 'removeBlock', id: 'x', block: PRINT_A_SUM.x },
  ]);
});

test('delete block empties only its own place in a slot that holds many values', () => {
  const inputs = [1, { block: 'x' }, 3];
  const world = makeFakeWorld(
    { call: { name: 'logic.do', slots: { inputs } }, x: { name: 'turtle.x' } },
    ['call'],
  );

  runBlock(deleteBlock, world, { block: 'x' });

  expect(world.applied[0]?.changes[0]).toEqual({
    kind: 'setSlot',
    id: 'call',
    slot: 'inputs',
    before: inputs,
    after: [1, null, 3],
  });
});

test('delete block takes away a block, everything inside it and below it, in one edit step', () => {
  const world = makeFakeWorld(START_WITH_NOTE, ['s1', 'loose']);

  runBlock(deleteBlock, world, { block: 'n1' });

  const changes = world.applied[0]?.changes ?? [];
  expect(changes[0]).toEqual({
    kind: 'setLink',
    parent: 's1',
    place: { kind: 'mouth', mouth: 'do' },
    before: 'n1',
  });
  const removedIds = changes.slice(1).map((change) => change.kind === 'removeBlock' && change.id);
  expect(removedIds.toSorted()).toEqual(['n1', 'p1', 'w1']);
});

test('delete block on a stack top takes away the whole stack', () => {
  const world = makeFakeWorld(START_WITH_NOTE, ['s1', 'loose']);

  runBlock(deleteBlock, world, { block: 'loose' });

  expect(world.applied[0]?.changes).toEqual([
    { kind: 'removeStack', index: 1, stack: { top: 'loose', x: 100, y: 120 } },
    { kind: 'removeBlock', id: 'loose', block: { name: 'music.rest' } },
  ]);
});
