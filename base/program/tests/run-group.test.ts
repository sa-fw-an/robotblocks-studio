import { expect, test } from 'vitest';
import type { EditStep } from '@rbs/plugin-api';
import { makeSmallProgram } from './test-setup';

function setTimes(before: number, after: number, source: EditStep['source']): EditStep {
  return {
    label: 'Change value',
    source,
    changes: [{ kind: 'setSlot', id: 'b2', slot: 'times', before, after }],
    focus: ['b2'],
  };
}

function timesNow(program: ReturnType<typeof makeSmallProgram>['program']) {
  return program.read().blocks.b2?.slots?.times;
}

test("one run's changes undo as one step", () => {
  const { program } = makeSmallProgram();
  program.apply(setTimes(4, 5, 'run'));
  program.apply(setTimes(5, 6, 'run'));
  program.apply(setTimes(6, 7, 'run'));

  program.undo();

  expect(timesNow(program)).toBe(4);
  expect(program.canUndo()).toBe(false);
});

test('redo brings back the whole group of a run', () => {
  const { program } = makeSmallProgram();
  program.apply(setTimes(4, 5, 'run'));
  program.apply(setTimes(5, 6, 'run'));
  program.undo();

  program.redo();

  expect(timesNow(program)).toBe(6);
});

test('a user edit during a run closes the group; the next program edit starts a new one', () => {
  const { program } = makeSmallProgram();
  program.apply(setTimes(4, 5, 'run'));
  program.apply(setTimes(5, 6, 'user'));
  program.apply(setTimes(6, 7, 'run'));

  program.undo();
  expect(timesNow(program)).toBe(6);
  program.undo();
  expect(timesNow(program)).toBe(5);
});

test('the next run starts a new group once the last one is closed', () => {
  const { program } = makeSmallProgram();
  program.apply(setTimes(4, 5, 'run'));
  program.closeRunGroup();
  program.apply(setTimes(5, 6, 'run'));

  program.undo();

  expect(timesNow(program)).toBe(5);
});

test('an undo during a run closes the group, so the next program edit is a step of its own', () => {
  const { program } = makeSmallProgram();
  program.apply(setTimes(4, 5, 'user'));
  program.apply(setTimes(5, 6, 'run'));
  program.undo();
  program.apply(setTimes(5, 7, 'run'));

  program.undo();

  expect(timesNow(program)).toBe(5);
});

test('tool steps are never grouped: each one undoes on its own', () => {
  const { program } = makeSmallProgram();
  program.apply(setTimes(4, 5, 'tool'));
  program.apply(setTimes(5, 6, 'tool'));

  program.undo();

  expect(timesNow(program)).toBe(5);
});

function toolStep(before: number, after: number): EditStep {
  return { ...setTimes(before, after, 'tool'), label: 'sea.net' };
}

test('a finished visit to a tool undoes as one step, and redoes as one', () => {
  const { program } = makeSmallProgram();
  program.apply(setTimes(4, 5, 'user'));
  const endVisit = program.startVisit('sea.net');
  program.apply(toolStep(5, 6));
  program.apply(toolStep(6, 7));
  endVisit();

  program.undo();
  expect(timesNow(program)).toBe(5);
  program.redo();
  expect(timesNow(program)).toBe(7);
});

test('a visit joins only its own steps, never the visit before it or an edit made during it', () => {
  const { program } = makeSmallProgram();
  const endFirst = program.startVisit('sea.net');
  program.apply(toolStep(4, 5));
  endFirst();
  const endSecond = program.startVisit('sea.net');
  program.apply(toolStep(5, 6));
  program.apply(setTimes(6, 7, 'user'));
  program.apply(toolStep(7, 8));
  endSecond();

  const seen = [1, 2, 3, 4].map(() => {
    program.undo();
    return timesNow(program);
  });

  expect(seen).toEqual([7, 6, 5, 4]);
});

test("undoing a visit that saved the tool's data many times brings back the data from before it", () => {
  const { program } = makeSmallProgram();
  const saveData = (before: string | undefined, after: string): EditStep => ({
    label: 'sea.net',
    source: 'tool',
    changes: [{ kind: 'setPluginData', plugin: 'logic', before, after }],
    focus: [],
  });
  program.apply({ ...saveData(undefined, 'first'), label: 'Other' });
  const endVisit = program.startVisit('sea.net');
  program.apply(saveData('first', 'second'));
  program.apply(saveData('second', 'third'));
  endVisit();

  program.undo();

  expect(program.read().pluginData).toEqual({ logic: 'first' });
});
