import type { EditStep, PlainValue } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { makeSmallProgram } from './test-setup';

const PLUGIN = 'logic';

function setData(before: PlainValue | undefined, after: PlainValue | undefined): EditStep {
  const change = {
    kind: 'setPluginData' as const,
    plugin: PLUGIN,
    ...(before === undefined ? {} : { before }),
    ...(after === undefined ? {} : { after }),
  };
  return { label: 'Edit', source: 'user', changes: [change], focus: [] };
}

// Someone's app, after its own change and then a change someone else made at the same moment.
function changeAtOnce(start: PlainValue | undefined, mine: PlainValue, theirs: PlainValue) {
  const { program } = makeSmallProgram();
  if (start !== undefined) program.apply(setData(undefined, start));
  const shared = program.share({ seq: 0, onWaiting: () => undefined });
  program.apply(setData(start, mine));
  const { dropped } = shared.receive([{ isMine: false, step: setData(start, theirs) }]);
  return { program, shared, dropped, data: () => program.read().pluginData[PLUGIN] };
}

test('two people who change different fields of the same plugin data both keep their change', () => {
  const start = { levels: { a: 1, b: 1 }, other: ['x'] };
  const both = changeAtOnce(
    start,
    { ...start, levels: { a: 5, b: 1 } },
    { ...start, levels: { a: 1, b: 7 } },
  );

  expect(both.dropped).toBe(0);
  expect(both.data()).toEqual({ levels: { a: 5, b: 7 }, other: ['x'] });
  expect(both.shared.waiting()[0]?.step.changes[0]).toMatchObject({
    before: { levels: { a: 1, b: 7 } },
    after: { levels: { a: 5, b: 7 } },
  });
});

test('two people who each save the first field both keep it', () => {
  const both = changeAtOnce(undefined, { levels: { a: 5 } }, { levels: { b: 7 } });

  expect(both.data()).toEqual({ levels: { a: 5, b: 7 } });
});

test('a field named constructor that the other person took away stays away', () => {
  const both = changeAtOnce({ a: 1, constructor: 5 }, { a: 2, constructor: 5 }, { a: 1 });

  expect(both.dropped).toBe(0);
  expect(both.data()).toEqual({ a: 2 });
});

test('two people who change the same field keep the first one the server got', () => {
  const both = changeAtOnce({ a: 1 }, { a: 5 }, { a: 7 });

  expect(both.dropped).toBe(1);
  expect(both.data()).toEqual({ a: 7 });
});

test("undo takes back your field and keeps the other person's, though it was the first data saved", () => {
  const both = changeAtOnce(undefined, { levels: { a: 5 } }, { levels: { b: 7 } });

  both.program.undo();

  expect(both.data()).toEqual({ levels: { b: 7 } });
});
