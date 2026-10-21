import { expect, test } from 'vitest';
import { makeSmallProgram } from './test-setup';

test('renaming a project changes its title but not its undo history or messages', () => {
  const { program, sent } = makeSmallProgram();
  const before = program.read();

  program.setTitle('Two counters');

  expect(program.read().title).toBe('Two counters');
  expect(program.read()).not.toBe(before);
  expect(program.canUndo()).toBe(false);
  expect(sent).toEqual([]);
});

test('the last-changed time is saved in the project file', () => {
  const { program } = makeSmallProgram();

  program.setModified('2026-10-01T09:00:00Z');

  expect(JSON.parse(program.save())).toMatchObject({ modified: '2026-10-01T09:00:00Z' });
});

test('setting the last-changed time keeps the same project object, so views do not redraw', () => {
  const { program } = makeSmallProgram();
  const before = program.read();

  program.setModified('2026-10-01T09:00:00Z');

  expect(program.read()).toBe(before);
  expect(program.read().modified).toBe('2026-10-01T09:00:00Z');
});
