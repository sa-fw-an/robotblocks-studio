import { beforeEach, expect, test, vi } from 'vitest';
import { getDb } from '../../git-planet/lib/db.ts';
import { gitHubError, github, makeFakeRepos } from './fake-github.ts';
import { useTemporaryLocalGithub } from './local-folder.ts';
import { send, startPlanet } from './planet-server.ts';

vi.mock('octokit', async () => ({ Octokit: (await import('./fake-github.ts')).FakeOctokit }));
vi.mock('../../git-planet/services/get-token.ts', () => ({
  getInstallationToken: () => Promise.resolve('test-token'),
}));
// Real mode needs every App setting and a key file that exists; this test file stands in for the key.
vi.mock('../../git-planet/config/git-config.ts', () => ({
  config: {
    org: 'test-org',
    appId: '1',
    installationId: '2',
    privateKeyPath: import.meta.filename,
  },
}));
useTemporaryLocalGithub();
vi.stubEnv('GITHUB_MODE', 'real');

const log = vi.spyOn(process.stderr, 'write');
let fake = makeFakeRepos();

beforeEach(() => {
  vi.clearAllMocks();
  log.mockReturnValue(true);
  getDb().exec('DELETE FROM projects; DELETE FROM accounts;');
  fake = makeFakeRepos();
  github.request.mockImplementation(fake.answer);
});

test.each([
  '/getProjectData?repoName=song',
  '/getProjectDataAtCommit?repoName=song&sha=abc',
  '/commitHistory?repoName=song',
  '/openPR?repo=song',
  '/thumbnail/song',
])('while GitHub is down, %s answers busy', async (path) => {
  const address = await startPlanet();
  github.request.mockRejectedValue(gitHubError(503, 'Service Unavailable'));

  expect(await send(address, 'GET', path)).toEqual({ status: 503, body: { error: 'busy' } });
});
