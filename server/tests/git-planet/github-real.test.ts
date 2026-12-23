import { beforeEach, expect, test, vi } from 'vitest';
import { getDb } from '../../git-planet/lib/db.ts';
import { githubReal } from '../../git-planet/lib/github-real.ts';
import { fieldOf } from '../../json.ts';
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

const BIG_SAVE = 'a'.repeat(1_500_000);
const toBase64 = (words: string) => Buffer.from(words).toString('base64');
const routesCalled = () => github.request.mock.calls.map((call) => String(call[0]));

const log = vi.spyOn(process.stderr, 'write');
let fake = makeFakeRepos();

beforeEach(() => {
  vi.clearAllMocks();
  log.mockReturnValue(true);
  getDb().exec('DELETE FROM projects; DELETE FROM accounts;');
  fake = makeFakeRepos();
  github.request.mockImplementation(fake.answer);
});

async function makeRepo(name: string, save = 'song'): Promise<void> {
  await githubReal.createRepo(name, '');
  const file = { path: 'projectData.json', base64: toBase64(save), message: 'Add' };
  await githubReal.putFile(name, file);
}

test('a save over 1 MB comes back whole', async () => {
  await makeRepo('big', BIG_SAVE);

  expect((await githubReal.getFile('big', 'projectData.json')).text).toBe(BIG_SAVE);
});

test('the sha and size of a save come without the save itself', async () => {
  await makeRepo('big', BIG_SAVE);
  const { sha } = await githubReal.getFile('big', 'projectData.json');
  github.request.mockClear();

  expect(await githubReal.getFileSha('big', 'projectData.json')).toBe(sha);
  expect(await githubReal.saveBytes('big')).toBe(BIG_SAVE.length);

  const paths = github.request.mock.calls.map((call) => fieldOf(call[1], 'path'));
  expect(paths).toEqual(['', '']);
});

test('a file that is not there has no sha', async () => {
  await makeRepo('plain');

  await expect(githubReal.getFileSha('plain', 'thumbnail.png')).rejects.toMatchObject({
    status: 404,
  });
});

test('two files written at the same time are both kept', async () => {
  await githubReal.createRepo('two', '');

  await Promise.all(
    ['a.json', 'b.json'].map((path) =>
      githubReal.putFile('two', { path, base64: toBase64(path), message: 'Add' }),
    ),
  );

  expect((await githubReal.getFile('two', 'a.json')).text).toBe('a.json');
  expect((await githubReal.getFile('two', 'b.json')).text).toBe('b.json');
});

test('a list of versions has every page, up to 500', async () => {
  await makeRepo('old');
  fake.lists.commits = Array.from({ length: 230 }, (_item, index) => ({ sha: String(index) }));
  expect(await githubReal.listCommits('old')).toEqual(fake.lists.commits);

  fake.lists.commits = Array.from({ length: 700 }, (_item, index) => ({ sha: String(index) }));
  expect(await githubReal.listCommits('old')).toHaveLength(500);
});

test('every offer is listed, and no pull request from a repo outside Planet', async () => {
  await makeRepo('liked');
  const base = { repo: { id: 1 } };
  const offers = Array.from({ length: 40 }, (_item, number) => {
    return { number, base, head: { ref: `pr-${number}`, repo: { id: 1 } } };
  });
  const fromOutside = { number: 99, base, head: { ref: 'main', repo: { id: 2 } } };
  const fromDeleted = { number: 98, base, head: { ref: 'main', repo: null } };
  fake.lists.pulls = [fromOutside, fromDeleted, ...offers];

  expect(await githubReal.listOpenPulls('liked')).toEqual(offers);
});

test('closing a pull request from outside Planet deletes no branch of the project', async () => {
  const pull = { head: { ref: 'main', repo: { id: 2 } }, base: { repo: { id: 1 } } };
  github.request.mockResolvedValue({ data: pull });

  await githubReal.closePull('liked', 1);

  expect(routesCalled()).toEqual(['PATCH /repos/{owner}/{repo}/pulls/{pull_number}']);
});

test('an offer whose branch is gone already can still be closed', async () => {
  await makeRepo('liked');
  github.request
    .mockResolvedValueOnce({
      data: { head: { ref: 'pr-1', repo: { id: 1 } }, base: { repo: { id: 1 } } },
    })
    .mockRejectedValueOnce(gitHubError(422, 'Reference does not exist'));

  await expect(githubReal.closePull('liked', 1)).resolves.toBeUndefined();
});

test('a new repo has no wiki, projects or issues, and keeps inside the limits of GitHub', async () => {
  const ending = '-0c4f3f1e-59a5-4a39-8a5e-0d8a1f6c2b11';

  const { name } = await githubReal.createRepo(
    `fork-${'n'.repeat(100)}${ending}`,
    `Two\nlines ${'d'.repeat(900)}`,
  );
  await githubReal.setTopics(
    name,
    Array.from({ length: 30 }, (_item, index) => `tag-${index}`),
  );

  expect(name).toHaveLength(100);
  expect(name.endsWith(ending)).toBe(true);
  const [created, topics] = github.request.mock.calls.map((call): unknown => call[1]);
  expect(created).toMatchObject({ has_wiki: false, has_projects: false, has_issues: false });
  expect(fieldOf(created, 'description')).toMatch(/^Two lines d{340}$/);
  expect(fieldOf(topics, 'names')).toHaveLength(20);
});

test('an @name in a report calls nobody', async () => {
  const report = { title: 'Report', body: 'ask @someone', labels: [], about: 'song', sentBy: '' };

  await githubReal.createIssue('reports', report);

  expect(fieldOf(github.createIssue.mock.calls[0]?.[0], 'body')).toBe('ask @\u200bsomeone');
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
