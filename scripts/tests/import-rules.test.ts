import { join } from 'node:path';
import { cruise } from 'dependency-cruiser';
import { expect, test } from 'vitest';
import config from '../../.dependency-cruiser.js';

const FIXTURE_ROOT = join(import.meta.dirname, '../fixtures/imports');
const REPO_ROOT = join(import.meta.dirname, '../..');

async function findBrokenRules(fixturePath: string): Promise<string[]> {
  const result = await cruise([fixturePath], {
    baseDir: FIXTURE_ROOT,
    validate: true,
    ruleSet: { forbidden: config.forbidden },
    tsPreCompilationDeps: true,
  });
  if (typeof result.output === 'string') throw new Error('expected a cruise result, got text');
  return result.output.summary.violations.map((violation) => violation.rule.name);
}

test.each([
  { fixture: 'base/kernel/uses-plugin.ts', rule: 'base-imports-no-plugin' },
  { fixture: 'base/kernel/uses-engine.ts', rule: 'kernel-imports-only-lower-layers' },
  { fixture: 'plugins/music/uses-kernel.ts', rule: 'plugin-imports-only-plugin-api' },
  {
    fixture: 'plugins/music/uses-logic-insides.ts',
    rule: 'plugin-imports-only-other-plugins-services',
  },
  {
    fixture: 'plugins/music/uses-sound-code.ts',
    rule: 'plugin-imports-other-plugins-services-as-types',
  },
  {
    fixture: 'plugins/music/tests/uses-engine.test.ts',
    rule: 'plugin-tests-import-only-plugin-api-and-kernel',
  },
  { fixture: 'plugins/music/uses-node.ts', rule: 'plugin-uses-only-allowed-libraries' },
  { fixture: 'plugins/cycle/first.ts', rule: 'no-circular' },
  { fixture: 'server/uses-library.ts', rule: 'server-uses-only-allowed-packages' },
  { fixture: 'base/kernel/uses-express.ts', rule: 'server-libraries-only-in-server' },
  { fixture: 'server/uses-jsonwebtoken.ts', rule: 'jsonwebtoken-only-in-git-planet' },
  { fixture: 'server/uses-plugin.ts', rule: 'server-imports-no-app-code' },
  { fixture: 'base/kernel/uses-server.ts', rule: 'nothing-imports-server' },
])('$fixture breaks $rule', async ({ fixture, rule }) => {
  expect(await findBrokenRules(fixture)).toContain(rule);
});

test.each([
  'plugins/music/uses-sound-type.ts',
  'plugins/music/tests/reads-files.test.ts',
  'plugins/music/tests/uses-kernel.test.ts',
  'server/uses-node.ts',
])('%s breaks no rule', async (fixture) => {
  expect(await findBrokenRules(fixture)).toEqual([]);
});

test('the server may use its libraries, and git-planet may use jsonwebtoken', async () => {
  const result = await cruise(['server/start-server.ts', 'server/git-planet/lib/generate-jwt.ts'], {
    baseDir: REPO_ROOT,
    validate: true,
    ruleSet: { forbidden: config.forbidden },
    tsPreCompilationDeps: true,
    doNotFollow: { path: 'node_modules' },
  });
  if (typeof result.output === 'string') throw new Error('expected a cruise result, got text');
  const brokenRules = result.output.summary.violations.map((violation) => violation.rule.name);

  expect(brokenRules).toEqual([]);
});
