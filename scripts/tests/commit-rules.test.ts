import lint from '@commitlint/lint';
import load from '@commitlint/load';
import { expect, test } from 'vitest';

async function checkMessage(message: string): Promise<string[]> {
  const config = await load({}, { cwd: import.meta.dirname });
  const result = await lint(message, config.rules);
  return result.errors.map((error) => error.name);
}

test('a message with a type, a scope and a summary passes', async () => {
  expect(await checkMessage('feat(studio): show the empty window')).toEqual([]);
});

test('the server folder is a scope', async () => {
  expect(await checkMessage('feat(server): add the health route')).toEqual([]);
});

test('a message with no type fails', async () => {
  expect(await checkMessage('added stuff')).toContain('type-empty');
});

test('a message with no scope fails', async () => {
  expect(await checkMessage('feat: add pause')).toContain('scope-empty');
});

test('a scope that is not a package or a fixed scope fails', async () => {
  expect(await checkMessage('feat(everything): add pause')).toContain('scope-enum');
});

test('a type outside the list fails', async () => {
  expect(await checkMessage('wip(studio): add pause')).toContain('type-enum');
});

test('a summary longer than 72 characters fails', async () => {
  const longSummary = 'add '.repeat(20).trim();
  expect(await checkMessage(`feat(studio): ${longSummary}`)).toContain('header-max-length');
});
