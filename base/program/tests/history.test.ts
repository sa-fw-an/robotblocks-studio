import { expect, test } from 'vitest';
import { defineBlock } from '@rbs/plugin-api';
import type { BlockDefinition, Change, EditStep } from '@rbs/plugin-api';
import { createProgram } from '../src/index';
import { makeProject, makeSetup, makeSmallProgram, TEST_BLOCKS } from './test-setup';

function setTimes(before: number, after: number): EditStep {
  return {
    label: 'Change value',
    source: 'user',
    changes: [{ kind: 'setSlot', id: 'b2', slot: 'times', before, after }],
    focus: ['b2'],
  };
}

test('a new step after an undo clears redo', () => {
  const { program } = makeSmallProgram();
  program.apply(setTimes(4, 5));
  program.undo();
  program.apply(setTimes(4, 6));

  expect(program.canRedo()).toBe(false);
});

test('undo with nothing to undo changes nothing', () => {
  const { program, sent } = makeSmallProgram();
  const before = program.read();
  program.undo();

  expect(program.read()).toBe(before);
  expect(sent).toEqual([]);
});

test('undo history keeps only the last 200 steps', () => {
  const { program } = makeSmallProgram();
  for (let times = 4; times < 254; times++) program.apply(setTimes(times, times + 1));
  for (let i = 0; i < 250; i++) program.undo();

  expect(program.read().blocks.b2?.slots).toEqual({ times: 54 });
});

test('a step that sets a value to what it already is is dropped', () => {
  const { program, sent } = makeSmallProgram();
  program.apply(setTimes(4, 4));

  expect(program.canUndo()).toBe(false);
  expect(sent).toEqual([]);
});

test('program.changed fires once per step with the ids added, removed and changed', () => {
  const { program, sent } = makeSmallProgram();
  program.apply({
    label: 'Add block',
    source: 'user',
    changes: [
      { kind: 'addBlock', id: 'b4', block: { name: 'logic.print', slots: { words: 'x' } } },
      { kind: 'setLink', parent: 'b3', place: { kind: 'next' }, after: 'b4' },
      { kind: 'setSlot', id: 'b2', slot: 'times', before: 4, after: 2 },
    ],
    focus: ['b4'],
  });

  expect(sent).toEqual([
    {
      name: 'program.changed',
      data: {
        label: 'Add block',
        source: 'user',
        added: ['b4'],
        removed: [],
        changed: ['b2', 'b3'],
      },
    },
  ]);
});

test('undo and redo send program.changed with source undo and redo', () => {
  const { program, sent } = makeSmallProgram();
  program.apply(setTimes(4, 5));
  program.undo();
  program.redo();

  expect(sent.map((message) => message.data)).toMatchObject([
    { source: 'user' },
    { source: 'undo' },
    { source: 'redo' },
  ]);
});

test('a listener that edits while handling program.changed is stopped', () => {
  const { setup } = makeSetup();
  const project = makeProject({ b2: { name: 'logic.repeat', slots: { times: 4 } } }, [
    { top: 'b2', x: 0, y: 0 },
  ]);
  const program = createProgram(
    {
      ...setup,
      send: () => {
        program.apply(setTimes(5, 6));
      },
    },
    project,
  );

  expect(() => {
    program.apply(setTimes(4, 5));
  }).toThrow('program.changed');
});

test('an undo that can no longer apply clears the history and throws', () => {
  const { setup } = makeSetup();
  const blocks: Record<string, BlockDefinition | undefined> = { ...TEST_BLOCKS };
  const project = makeProject({ b2: { name: 'logic.repeat', slots: { times: 4 } } }, [
    { top: 'b2', x: 0, y: 0 },
  ]);
  const program = createProgram({ ...setup, findBlock: (fullName) => blocks[fullName] }, project);
  program.apply(setTimes(4, 5));
  program.apply(setTimes(5, 6));
  blocks['logic.repeat'] = defineBlock({ name: 'repeat', palette: 'logic', shape: 'command' });

  expect(() => {
    program.undo();
  }).toThrow('no slot called times');
  expect(program.canUndo()).toBe(false);
});

test('an edit step with an unknown change kind is refused and never reaches the history', () => {
  const { program } = makeSmallProgram();
  // A plugin's edit step comes from outside, so its kind may be one the types don't know.
  const unknownChange = { kind: 'paintBlock', id: 'b2' } as unknown as Change;

  expect(() => {
    program.apply({ label: 'Paint', source: 'user', changes: [unknownChange], focus: [] });
  }).toThrow('paintBlock');
  expect(program.canUndo()).toBe(false);
});
