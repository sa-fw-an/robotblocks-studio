import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { getDb } from '../../git-planet/lib/db.ts';
import { githubLocal } from '../../git-planet/lib/github-local.ts';
import { httpError } from '../../git-planet/lib/http-error.ts';
import { shareOnPlanet, useTemporaryLocalGithub } from './local-folder.ts';
import { send, sendAs, startPlanet } from './planet-server.ts';

const folder = useTemporaryLocalGithub();
const repos = join(folder, 'repos', 'local');
const listRepos = () => (existsSync(repos) ? readdirSync(repos).sort() : []);

beforeEach(() => {
  vi.spyOn(process.stderr, 'write').mockReturnValue(true);
});

afterEach(() => {
  vi.restoreAllMocks();
});

const COPIES = [
  ['/create', { repoName: 'song', projectData: 'b25l' }],
  ['/fork', { repositoryName: 'song' }],
  ['/forkHistory', { sourceRepo: 'song' }],
] as const;

test.each(COPIES)('%s that finds Planet full leaves no repo behind', async (path, body) => {
  const address = await startPlanet();
  await send(address, 'POST', '/create', { repoName: 'song', projectData: 'b25l' });
  const before = listRepos();
  const full = () => Promise.reject(httpError(507, 'planet-full'));
  // The last thing each does before its place in the lists.
  vi.spyOn(githubLocal, 'setTopics').mockImplementation(full);
  vi.spyOn(githubLocal, 'getDescription').mockImplementation(full);

  const { status } = await send(address, 'POST', path, body);

  expect(status).toBe(507);
  expect(before).toContain('song');
  expect(listRepos()).toEqual(before);
});

test.each(COPIES)(
  '%s from an account deleted meanwhile leaves no repo behind',
  async (path, body) => {
    const address = await startPlanet();
    await send(address, 'POST', '/create', { repoName: 'song', projectData: 'b25l' });
    shareOnPlanet('song');
    const before = listRepos();
    const createRepo = githubLocal.createRepo.bind(githubLocal);
    vi.spyOn(githubLocal, 'createRepo').mockImplementation((...repo) => {
      getDb().prepare("DELETE FROM accounts WHERE username = 'gone'").run();
      return createRepo(...repo);
    });

    const { status } = await sendAs('gone')(address, 'POST', path, body);

    expect(status).toBe(500);
    expect(listRepos()).toEqual(before);
  },
);

test('a repo git could not start does not keep its name taken', async () => {
  const { PATH } = process.env;
  vi.stubEnv('PATH', '');
  await expect(githubLocal.createRepo('never-started', '')).rejects.toThrow('spawn git ENOENT');
  vi.stubEnv('PATH', PATH);

  expect(listRepos()).not.toContain('never-started');
});
