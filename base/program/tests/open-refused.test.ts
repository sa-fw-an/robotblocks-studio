import { expect, test } from 'vitest';
import { createProgram, ProjectFileError } from '../src/index';
import { makeProject, makeSetup } from './test-setup';

function makeOpenProgram() {
  const { setup } = makeSetup();
  return createProgram(setup, makeProject({}, []));
}

test('broken JSON is a damaged file', () => {
  const program = makeOpenProgram();

  expect(() => program.open('{ "format": 1,')).toThrow(new ProjectFileError('damaged'));
});

test('JSON that is not a project is refused', () => {
  const program = makeOpenProgram();

  expect(() => program.open('[1, 2, 3]')).toThrow(new ProjectFileError('notAProject'));
});

test('a file with neither usable blocks nor usable stacks is a damaged file', () => {
  const program = makeOpenProgram();
  const file = { ...makeProject({}, []), blocks: [], stacks: 'none' };

  expect(() => program.open(JSON.stringify(file))).toThrow(new ProjectFileError('damaged'));
});

test('a newer format is refused and the open project stays', () => {
  const program = makeOpenProgram();
  const before = program.read();
  const file = { ...makeProject({}, []), format: 2 };

  expect(() => program.open(JSON.stringify(file))).toThrow(new ProjectFileError('newerFormat'));
  expect(program.read()).toBe(before);
});
