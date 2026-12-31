import lint from '@commitlint/lint';
import load from '@commitlint/load';
import { expect, test } from 'vitest';

async function checkMessage(message: string): Promise<string[]> {
  const config = await load({}, { cwd: import.meta.dirname });
  const result = await lint(message, config.rules);
  return result.errors.map((error) => error.name);
}

test.each(['feat(studio): show the empty window', 'feat(server): add the health route'])(
  'the message "%s" passes',
  async (message) => {
    expect(await checkMessage(message)).toEqual([]);
  },
);

test.each([
  ['added stuff', 'type-empty'],
  ['feat: add pause', 'scope-empty'],
  ['feat(everything): add pause', 'scope-enum'],
  ['wip(studio): add pause', 'type-enum'],
  [`feat(studio): ${'add '.repeat(20).trim()}`, 'header-max-length'],
])('the message "%s" breaks %s', async (message, rule) => {
  expect(await checkMessage(message)).toContain(rule);
});
