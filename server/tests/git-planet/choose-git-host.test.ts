import { afterEach, expect, test, vi } from 'vitest';
import {
  announceGitHostMode,
  getGitHost,
  gitHostMode,
} from '../../git-planet/lib/choose-git-host.ts';
import { githubLocal } from '../../git-planet/lib/github-local.ts';
import { githubReal } from '../../git-planet/lib/github-real.ts';

const settings = vi.hoisted(() => ({ org: '', appId: '', installationId: '', privateKeyPath: '' }));
vi.mock('../../git-planet/config/git-config.ts', () => ({ config: settings }));

function fillInApp(): void {
  Object.assign(settings, {
    org: 'test-org',
    appId: '1',
    installationId: '2',
    privateKeyPath: import.meta.filename,
  });
}

afterEach(() => {
  vi.unstubAllEnvs();
  Object.assign(settings, { org: '', appId: '', installationId: '', privateKeyPath: '' });
});

test('with no settings at all, Planet uses the local stand-in', () => {
  vi.stubEnv('GITHUB_MODE', undefined);

  expect(gitHostMode()).toBe('local');
  expect(getGitHost()).toBe(githubLocal);
});

test('the App settings alone never switch to the real GitHub', () => {
  fillInApp();

  expect(gitHostMode()).toBe('local');
});

test('GITHUB_MODE=real without the App settings stays local', () => {
  vi.stubEnv('GITHUB_MODE', 'real');

  expect(gitHostMode()).toBe('local');
});

test('GITHUB_MODE=real with a missing key file stays local', () => {
  vi.stubEnv('GITHUB_MODE', 'real');
  fillInApp();
  settings.privateKeyPath = 'no-such-key.pem';

  expect(gitHostMode()).toBe('local');
});

test('GITHUB_MODE=real with every App setting and its key uses the real GitHub', () => {
  vi.stubEnv('GITHUB_MODE', 'real');
  fillInApp();

  expect(gitHostMode()).toBe('real');
  expect(getGitHost()).toBe(githubReal);
});

test('the log says which GitHub Planet uses', () => {
  const write = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
  vi.stubEnv('LOCAL_GITHUB_DIR', 'some/folder');

  announceGitHostMode();

  expect(write).toHaveBeenCalledWith(
    expect.stringContaining('local stand-in for GitHub in some/folder'),
  );
  write.mockRestore();
});
