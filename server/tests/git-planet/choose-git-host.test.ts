import { afterEach, expect, test, vi } from 'vitest';
import { getGitHost, gitHostMode } from '../../git-planet/lib/choose-git-host.ts';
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

test('Planet stays local without GITHUB_MODE=real, an App setting or its key file', () => {
  fillInApp();
  expect(gitHostMode()).toBe('local');

  vi.stubEnv('GITHUB_MODE', 'real');
  settings.privateKeyPath = 'no-such-key.pem';
  expect(gitHostMode()).toBe('local');

  fillInApp();
  settings.org = '';
  expect(gitHostMode()).toBe('local');
});

test('GITHUB_MODE=real with every App setting and its key uses the real GitHub', () => {
  vi.stubEnv('GITHUB_MODE', 'real');
  fillInApp();

  expect(gitHostMode()).toBe('real');
  expect(getGitHost()).toBe(githubReal);
});
