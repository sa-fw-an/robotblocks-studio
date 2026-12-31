import { expect, test } from 'vitest';
import type { Change, EditStep, SharedProject } from '@rbs/plugin-api';
import { makeSmallProgram } from './test-setup';

function step(...changes: Change[]): EditStep {
  return { label: 'Edit', source: 'user', changes, focus: [] };
}

function setSlot(id: string, slot: string, before: number | string, after: number | string) {
  return step({ kind: 'setSlot', id, slot, before, after });
}

const setTimes = (before: number, after: number) => setSlot('b2', 'times', before, after);
const setWords = (before: string, after: string) => setSlot('b3', 'words', before, after);

function addPrint(id: string, index: number): EditStep {
  const stack = { top: id, x: 0, y: 0 };
  return step(
    { kind: 'addBlock', id, block: { name: 'logic.print' } },
    { kind: 'addStack', index, stack },
  );
}

function shareSmallProgram() {
  const { program, sent } = makeSmallProgram();
  return { program, sent, shared: program.share({ seq: 0, onWaiting: () => undefined }) };
}

type Person = ReturnType<typeof shareSmallProgram>;

// What the server does: numbers one person's waiting steps, and sends them to everyone.
function sendAll(from: Person, others: Person[]): void {
  const steps = from.shared.waiting().map((waiting) => waiting.step);
  const asJson: unknown[] = JSON.parse(JSON.stringify(steps)) as unknown[];
  for (const other of others) {
    other.shared.receive(asJson.map((sent) => ({ isMine: false, step: sent })));
  }
  from.shared.receive(asJson.map((sent) => ({ isMine: true, step: sent })));
}

function blocksAndStacks({ program }: Person) {
  const { blocks, stacks } = program.read();
  return { blocks, stacks };
}

function receiveOne(shared: SharedProject, theirs: unknown) {
  return shared.receive([{ isMine: false, step: theirs }]);
}

test("another person's step changes the project, and says which blocks changed", () => {
  const { program, sent, shared } = shareSmallProgram();
  receiveOne(shared, setTimes(4, 9));

  expect(program.read().blocks.b2?.slots).toEqual({ times: 9 });
  expect(shared.seq()).toBe(1);
  expect(sent.at(-1)).toMatchObject({
    name: 'program.changed',
    data: { source: 'shared', changed: ['b2'], added: [], removed: [] },
  });
});

// `constructor` is in every JavaScript object, so a plain look-up finds it where it was never put.
test('a block and its unknown parts may be named constructor, and undo puts them back', () => {
  const { program, sent, shared } = shareSmallProgram();
  const block = { name: 'gone.box', slots: { constructor: 1 }, inside: { constructor: 'b9' } };
  const known = { name: 'logic.print', slots: { words: 'x', constructor: 2 } };
  receiveOne(
    shared,
    step(
      { kind: 'addBlock', id: 'constructor', block },
      { kind: 'addBlock', id: 'b9', block: known },
      { kind: 'addStack', index: 0, stack: { top: 'constructor', x: 0, y: 0 } },
    ),
  );
  expect(sent.at(-1)).toMatchObject({ data: { added: ['b9', 'constructor'], changed: [] } });
  const before = program.read();

  const place = { kind: 'mouth' as const, mouth: 'constructor' };
  program.apply(
    step(
      { kind: 'setLink', parent: 'constructor', place, before: 'b9' },
      { kind: 'removeBlock', id: 'b9', block: known },
      { kind: 'setSlot', id: 'constructor', slot: 'constructor', before: 1 },
    ),
  );
  program.apply(
    step(
      { kind: 'removeStack', index: 0, stack: { top: 'constructor', x: 0, y: 0 } },
      { kind: 'removeBlock', id: 'constructor', block: { name: 'gone.box' } },
    ),
  );
  program.undo();
  program.undo();

  expect(program.read().blocks).toEqual(before.blocks);
});

test('steps made at the same time end up the same for both people', () => {
  const ana = shareSmallProgram();
  const ben = shareSmallProgram();
  ana.program.apply(addPrint('a1', 1));
  ben.program.apply(addPrint('b9', 0));
  ben.program.apply(setTimes(4, 7));
  sendAll(ana, [ben]);
  sendAll(ben, [ana]);

  expect(blocksAndStacks(ana)).toEqual(blocksAndStacks(ben));
  expect(Object.keys(ana.program.read().blocks)).toEqual(expect.arrayContaining(['a1', 'b9']));
});

test('a waiting step that no longer fits is dropped, and counted', () => {
  const { program, shared } = shareSmallProgram();
  program.apply(setTimes(4, 5));
  program.apply(setWords('hi', 'mine'));

  expect(receiveOne(shared, setTimes(4, 9))).toEqual({ dropped: 1 });
  expect(program.read().blocks.b2?.slots).toEqual({ times: 9 });
  expect(program.read().blocks.b3?.slots).toEqual({ words: 'mine' });
});

test("undo takes back your own step and keeps the other person's", () => {
  const { program, shared } = shareSmallProgram();
  program.apply(setTimes(4, 5));
  receiveOne(shared, setWords('hi', 'theirs'));
  program.undo();

  expect(program.read().blocks.b2?.slots).toEqual({ times: 4 });
  expect(program.read().blocks.b3?.slots).toEqual({ words: 'theirs' });
  expect(shared.waiting()).toHaveLength(2);
});

test('undo still removes a stack after the list of stacks changed', () => {
  const { program, shared } = shareSmallProgram();
  program.apply(addPrint('a1', 1));
  receiveOne(shared, addPrint('c1', 0));
  program.undo();
  program.redo();
  program.undo();

  expect(program.read().stacks.map((stack) => stack.top)).toEqual(['c1', 'b1']);
});

test('undo after a redo puts a stack back where the other person had moved it', () => {
  const { program, shared } = shareSmallProgram();
  program.apply(addPrint('a1', 1));
  const block = { name: 'logic.print' };
  program.apply(
    step(
      { kind: 'removeStack', index: 1, stack: { top: 'a1', x: 0, y: 0 } },
      { kind: 'removeBlock', id: 'a1', block },
    ),
  );
  program.undo();
  sendAll({ program, shared, sent: [] }, []);
  const after = { x: 300, y: 400 };
  receiveOne(shared, step({ kind: 'moveStack', top: 'a1', before: { x: 0, y: 0 }, after }));
  program.redo();
  program.undo();

  expect(program.read().stacks.at(-1)).toEqual({ top: 'a1', ...after });
});

test('each edit of a running program is sent once, though they undo as one step', () => {
  const { program, shared } = shareSmallProgram();
  program.apply({ ...setTimes(4, 5), source: 'run' });
  program.apply({ ...setTimes(5, 6), source: 'run' });

  expect(shared.waiting().map((waiting) => waiting.step.changes.length)).toEqual([1, 1]);
});

test('an undo that no longer fits changes nothing and says so', () => {
  const ana = shareSmallProgram();
  ana.program.apply(setTimes(4, 5));
  sendAll(ana, []);
  receiveOne(ana.shared, setTimes(5, 6));
  ana.program.undo();

  expect(ana.program.read().blocks.b2?.slots).toEqual({ times: 6 });
  expect(ana.sent.at(-1)?.name).toBe('program.undoDropped');
});

const NAMELESS_BLOCK = {
  ...setTimes(4, 5),
  changes: [
    { kind: 'addBlock', id: 'b9', block: { name: 9 } },
    { kind: 'addStack', index: 0, stack: { top: 'b9', x: 0, y: 0 } },
  ],
};
const FAR_MOVE = {
  ...setTimes(4, 5),
  changes: [{ kind: 'moveStack', top: 'b1', before: { x: 10, y: 20 }, after: { x: 'far' } }],
};

const LINK_TO_NOTHING = step({
  kind: 'setLink',
  parent: 'b3',
  place: { kind: 'next' },
  after: 'toString',
});
const STACK_OF_NOTHING = step({
  kind: 'addStack',
  index: 0,
  stack: { top: 'constructor', x: 0, y: 0 },
});

test.each([
  ['nothing', null],
  ['an unknown change', { ...setTimes(4, 5), changes: [{ kind: 'runCode' }] }],
  ['a new block whose name is a number', NAMELESS_BLOCK],
  ['a move to a place that is not a number', FAR_MOVE],
  ['a step on a missing block', setSlot('nope', 'times', 1, 2)],
  ['a link to a block named like what every object has', LINK_TO_NOTHING],
  ['a stack of a block named like what every object has', STACK_OF_NOTHING],
  ['a value the slot refuses', setSlot('b2', 'times', 4, 'lots')],
])('receiving %s counts it, changes nothing, and lets the next step in', (_what, broken) => {
  const person = shareSmallProgram();
  const before = blocksAndStacks(person);
  receiveOne(person.shared, broken);

  expect(blocksAndStacks(person)).toEqual(before);
  expect(person.shared.seq()).toBe(1);
  receiveOne(person.shared, setTimes(4, 9));
  expect(person.program.read().blocks.b2?.slots).toEqual({ times: 9 });
});

test('the agreed text leaves out the steps still waiting', () => {
  const { program, shared } = shareSmallProgram();
  program.apply(setTimes(4, 5));

  expect(shared.agreedText()).toContain('"times": 4');
  expect(program.save()).toContain('"times": 5');
});

test('dropping the oldest waiting step keeps the ones after it', () => {
  const { program, shared } = shareSmallProgram();
  program.apply(setTimes(4, 5));
  program.apply(setWords('hi', 'mine'));

  expect(shared.dropFirstWaiting()).toEqual({ dropped: 0 });
  expect(program.read().blocks.b2?.slots).toEqual({ times: 4 });
  expect(program.read().blocks.b3?.slots).toEqual({ words: 'mine' });
  expect(shared.waiting()).toHaveLength(1);
});

test('a new title stays when steps come in', () => {
  const { program, shared } = shareSmallProgram();
  program.setTitle('My name for it');
  receiveOne(shared, setTimes(4, 9));

  expect(program.read().title).toBe('My name for it');
});

test('opening another project ends the sharing', () => {
  const { program, shared } = shareSmallProgram();
  program.open(program.save());
  program.apply(setTimes(4, 5));
  receiveOne(shared, setTimes(4, 9));

  expect(shared.isOn()).toBe(false);
  expect(shared.waiting()).toEqual([]);
  expect(program.read().blocks.b2?.slots).toEqual({ times: 5 });
});

test("joining again takes the project the others have, under this project's own id", () => {
  const { program } = makeSmallProgram();
  const theirs = makeSmallProgram().program;
  theirs.apply(setTimes(4, 8));
  program.apply(setWords('hi', 'old'));
  const agreedText = theirs.save().replace('p_test', 'p_theirs');
  const shared = program.share({ seq: 12, agreedText, onWaiting: () => undefined });

  expect(program.read().blocks).toEqual(theirs.read().blocks);
  expect(program.read().id).toBe('p_test');
  expect(program.canUndo()).toBe(false);
  expect(shared.seq()).toBe(12);
});

const PEOPLE = 3;
const ROUNDS = 400;

// A small seeded source, so a failure happens again: the numbers are the usual Lehmer ones.
function makeRandom(seed: number) {
  let state = seed;
  return (below: number) => {
    state = (state * 48271) % 2147483647;
    return state % below;
  };
}

function randomStep({ program }: Person, id: string, random: (below: number) => number): EditStep {
  const { blocks, stacks } = program.read();
  const stack = stacks[random(stacks.length)];
  const kind = random(4);
  if (kind === 0 || stack === undefined) return addPrint(id, random(stacks.length + 1));
  if (kind === 1 && stack.top !== 'b1') {
    const block = blocks[stack.top];
    if (block === undefined) throw new Error('A stack has no top block');
    return step(
      { kind: 'removeStack', index: stacks.indexOf(stack), stack },
      { kind: 'removeBlock', id: stack.top, block },
    );
  }
  if (kind === 2) {
    const { x, y } = stack;
    const after = { x: random(500), y: random(500) };
    return step({ kind: 'moveStack', top: stack.top, before: { x, y }, after });
  }
  const times = blocks.b2?.slots?.times;
  return step({ kind: 'setSlot', id: 'b2', slot: 'times', before: times, after: random(99) });
}

test.each([1, 2, 3, 4, 5])(
  'many edits, undos and late answers end up the same for all (%i)',
  (seed) => {
    const random = makeRandom(seed);
    const people = Array.from({ length: PEOPLE }, shareSmallProgram);
    const room: { from: Person; step: unknown }[] = [];
    const catchUp = (person: Person) => {
      const missed = room.slice(person.shared.seq());
      person.shared.receive(missed.map(({ from, step }) => ({ isMine: from === person, step })));
    };
    // As with the server: steps are taken only from an app that has every numbered step.
    const send = (person: Person) => {
      catchUp(person);
      const steps = person.shared.waiting().map((waiting) => structuredClone(waiting.step));
      room.push(...steps.map((made) => ({ from: person, step: made })));
    };
    for (let round = 0; round < ROUNDS; round++) {
      const person = people[random(PEOPLE)];
      if (person === undefined) continue;
      const action = random(6);
      if (action === 0) send(person);
      else if (action === 1) catchUp(person);
      else if (action === 2) person.program.undo();
      else person.program.apply(randomStep(person, `n${String(round)}`, random));
    }
    for (const person of people) send(person);
    for (const person of people) catchUp(person);

    const [first, ...others] = people.map(blocksAndStacks);
    expect(room.length).toBeGreaterThan(50);
    for (const other of others) expect(other).toEqual(first);
  },
);

test('steps that waited are put back when sharing starts again, with one that no longer fits left out', () => {
  const { program, shared } = shareSmallProgram();
  program.apply(setTimes(4, 5));
  program.apply(setWords('hi', 'mine'));
  const other = shareSmallProgram();
  other.program.apply(setTimes(4, 9));
  const agreedText = other.program.save();
  const waiting = shared.waiting();

  const again = program.share({ seq: 1, agreedText, waiting, onWaiting: () => undefined });

  expect(program.read().blocks.b2?.slots).toEqual({ times: 9 });
  expect(program.read().blocks.b3?.slots).toEqual({ words: 'mine' });
  expect(again.waiting().map(({ id }) => id)).toEqual([waiting[1]?.id]);
  program.apply(setWords('mine', 'more'));
  expect(waiting.map(({ id }) => id)).not.toContain(again.waiting()[1]?.id);
});
