import { join } from 'node:path';
import { ESLint } from 'eslint';
import { expect, test } from 'vitest';
import config from '../../eslint.config.js';

const FIXTURE_ROOT = join(import.meta.dirname, '../fixtures/lint');

async function findBrokenRules(fixturePath: string): Promise<(string | null)[]> {
  const eslint = new ESLint({
    cwd: FIXTURE_ROOT,
    overrideConfigFile: true,
    overrideConfig: config,
  });
  const [result] = await eslint.lintFiles([fixturePath]);
  return result?.messages.map((message) => message.ruleId) ?? [];
}

test.each([
  { fixture: 'base/kernel/feature-word-first.ts', rule: 'rbs/no-feature-words' },
  { fixture: 'base/kernel/feature-word-last.ts', rule: 'rbs/no-feature-words' },
  { fixture: 'base/kernel/feature-word-comment.ts', rule: 'rbs/no-feature-words' },
  { fixture: 'base/kernel/feature-word-template.ts', rule: 'rbs/no-feature-words' },
  { fixture: 'base/engine/date-now.ts', rule: 'no-restricted-properties' },
  { fixture: 'base/engine/set-timeout.ts', rule: 'no-restricted-globals' },
  { fixture: 'plugins/music/blocks/set-timeout.ts', rule: 'no-restricted-globals' },
  { fixture: 'plugins/music/math-random.ts', rule: 'no-restricted-properties' },
  { fixture: 'plugins/music/color-value.ts', rule: 'no-restricted-syntax' },
  { fixture: 'plugins/music/user-text.tsx', rule: 'no-restricted-syntax' },
  { fixture: 'plugins/music/console-log.ts', rule: 'no-console' },
  { fixture: 'plugins/music/empty-catch.ts', rule: 'no-empty' },
  { fixture: 'plugins/music/any-type.ts', rule: '@typescript-eslint/no-explicit-any' },
  { fixture: 'plugins/music/short-name.ts', rule: 'id-length' },
  { fixture: 'plugins/music/boolean-name.ts', rule: '@typescript-eslint/naming-convention' },
  { fixture: 'plugins/music/deep-nesting.ts', rule: 'max-depth' },
])('$fixture breaks $rule', async ({ fixture, rule }) => {
  expect(await findBrokenRules(fixture)).toContain(rule);
});

test('a colour value is allowed in colors.ts', async () => {
  expect(await findBrokenRules('plugins/music/colors.ts')).toEqual([]);
});

test('a feature word inside a longer word is allowed in the base', async () => {
  expect(await findBrokenRules('base/kernel/word-inside-word.ts')).toEqual([]);
});

test('a feature word inside a longer word is allowed in a base comment', async () => {
  expect(await findBrokenRules('base/kernel/word-inside-comment.ts')).toEqual([]);
});

test('BroadcastChannel is allowed in the base', async () => {
  expect(await findBrokenRules('base/kernel/broadcast-channel.ts')).toEqual([]);
});

test('setTimeout is allowed in the app layer', async () => {
  expect(await findBrokenRules('base/app/set-timeout.ts')).toEqual([]);
});

test('a disable comment does not switch a rule off', async () => {
  expect(await findBrokenRules('plugins/music/disable-comment.ts')).toContain('no-console');
});
