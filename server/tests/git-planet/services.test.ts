import { beforeEach, expect, test, vi } from 'vitest';
import { getDb } from '../../git-planet/lib/db.ts';
import { hashKey } from '../../git-planet/lib/hash.ts';
import { createRepo } from '../../git-planet/services/create-repo.ts';
import { getCommitHistory } from '../../git-planet/services/get-commit-history.ts';
import { getProjectData } from '../../git-planet/services/get-project-data.ts';
import {
  toggleProjectVisibility,
  VisibilityError,
} from '../../git-planet/services/toggle-visibility.ts';
import { fieldOf } from '../../json.ts';
import { fileAnswer, github } from './fake-github.ts';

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
vi.stubEnv('SQLITE_PATH', ':memory:');
vi.stubEnv('GITHUB_MODE', 'real');

const NAME_TAKEN = Object.assign(new Error('Repository creation failed.'), {
  status: 422,
  response: { data: { errors: [{ message: 'name already exists on this account' }] } },
});

beforeEach(() => {
  vi.clearAllMocks();
});

test('createRepo makes a public repo with the save, metadata and topics', async () => {
  github.request.mockResolvedValueOnce({
    data: { name: 'my-song', html_url: 'https://github.com/test-org/my-song' },
  });

  const url = await createRepo(
    'my-song',
    'c29uZw==',
    { hashedKey: 'h' },
    { description: 'A song', theme: 'Rock,Hip Hop' },
  );

  expect(url).toBe('https://github.com/test-org/my-song');
  expect(github.request).toHaveBeenCalledWith(
    'POST /orgs/{org}/repos',
    expect.objectContaining({ name: 'my-song', private: false }),
  );
  const paths = github.request.mock.calls.map((call) => fieldOf(call[1], 'path'));
  expect(paths).toEqual(expect.arrayContaining(['projectData.json', 'metaData.json']));
  expect(github.request).toHaveBeenCalledWith(
    'PUT /repos/{owner}/{repo}/topics',
    expect.objectContaining({ names: ['rock', 'hip-hop'] }),
  );
});

test('createRepo adds a random ending when the name is taken', async () => {
  github.request
    .mockRejectedValueOnce(NAME_TAKEN)
    .mockImplementation((_route: string, params: { name?: string }) =>
      Promise.resolve({
        data: { name: params.name, html_url: `https://github.com/test-org/${String(params.name)}` },
      }),
    );

  const url = await createRepo('my-song', 'x', {}, { description: '', theme: 'default' });

  expect(url).toMatch(/\/my-song-[0-9a-f-]{36}$/);
});

test('createRepo passes on any other GitHub error', async () => {
  github.request.mockRejectedValueOnce(
    Object.assign(new Error('Bad credentials'), { status: 401 }),
  );

  await expect(createRepo('my-song', 'x', {}, { description: '', theme: '' })).rejects.toThrow(
    'Bad credentials',
  );
});

test('getCommitHistory gives the list of commits, not the whole answer', async () => {
  const commits = [{ sha: 'one' }, { sha: 'two' }];
  github.request.mockResolvedValueOnce({ status: 200, headers: {}, data: commits });

  expect(await getCommitHistory('my-song')).toEqual(commits);
  expect(github.request).toHaveBeenCalledWith(
    'GET /repos/{owner}/{repo}/commits',
    expect.objectContaining({ owner: 'test-org', repo: 'my-song' }),
  );
});

test('getProjectData gives a saved text as it is, and encodes an older save for the app', async () => {
  github.request.mockResolvedValueOnce(fileAnswer('c29uZw=='));
  expect(await getProjectData('new-song')).toBe('c29uZw==');

  github.request.mockResolvedValueOnce(fileAnswer([[0, 'start']]));
  const encoded = await getProjectData('old-song');
  expect(JSON.parse(decodeURIComponent(Buffer.from(encoded, 'base64').toString()))).toEqual([
    [0, 'start'],
  ]);
});

test('toggleProjectVisibility changes only a project whose key matches', () => {
  getDb()
    .prepare('INSERT INTO projects (repoName, visible, hashedKey) VALUES (?, 1, ?)')
    .run('owned', hashKey('owner-key'));
  getDb()
    .prepare("INSERT INTO projects (repoName, visible, hashedKey) VALUES ('no-key', 1, '')")
    .run();

  toggleProjectVisibility('owned', 'owner-key', false);

  expect(getDb().prepare("SELECT visible FROM projects WHERE repoName = 'owned'").get()).toEqual({
    visible: 0,
  });
  expect(() => {
    toggleProjectVisibility('owned', 'wrong', true);
  }).toThrow(VisibilityError);
  expect(() => {
    toggleProjectVisibility('no-key', '', true);
  }).toThrow('Invalid key');
  expect(() => {
    toggleProjectVisibility('missing', 'owner-key', true);
  }).toThrow('Project not found');
});
