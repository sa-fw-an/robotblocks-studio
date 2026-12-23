import { expect, test, vi } from 'vitest';
import { logError } from '../../git-planet/lib/log-error.ts';
import { gitEnvironment, runGit } from '../../git-planet/lib/run-git.ts';

test("git never sees the server's keys", async () => {
  vi.stubEnv('AI_API_KEY', 'secret-key');

  expect(JSON.stringify(gitEnvironment())).not.toContain('secret-key');
  const seen = await runGit(['-c', 'alias.show-env=!env', 'show-env']);
  expect(seen.toString()).toContain('GIT_CONFIG_NOSYSTEM=1');
  expect(seen.toString()).not.toContain('secret-key');
  vi.stubEnv('AI_API_KEY', '');
});

test('many git calls at once all get their turn', async () => {
  const versions = await Promise.all(Array.from({ length: 30 }, () => runGit(['--version'])));

  expect(versions.every((version) => version.toString().startsWith('git version'))).toBe(true);
});

test("a stranger's words in an error make one short line in the log", () => {
  const write = vi.spyOn(process.stderr, 'write').mockReturnValue(true);

  logError('here', new Error(`one\n[fake] two\u001b[2J${'x'.repeat(1000)}`));

  const line = String(write.mock.calls[0]?.[0]);
  write.mockRestore();
  expect(line.slice(0, -1)).not.toMatch(/\p{Cc}/u);
  expect(line.length).toBeLessThan(400);
});
