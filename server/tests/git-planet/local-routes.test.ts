import { expect, test, vi } from 'vitest';
import { fieldOf } from '../../json.ts';
import { useTemporaryLocalGithub } from './local-folder.ts';
import { send, startPlanet } from './planet-server.ts';
import { asDataUrl, pngOfSize } from './sample-pictures.ts';

// No mocks: the git routes run end to end against the local stand-in for GitHub.
vi.stubEnv('SQLITE_PATH', ':memory:');
useTemporaryLocalGithub();

const listOf = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const PNG = pngOfSize(240, 180);

async function createProject(address: string, repoName: string) {
  const { body } = await send(address, 'POST', '/create', {
    repoName,
    projectData: 'b25l',
    thumbnail: asDataUrl(PNG),
  });
  return { repository: String(fieldOf(body, 'repository')), key: String(fieldOf(body, 'key')) };
}

test('commitHistory lists each change, and getProjectDataAtCommit gives the save at an old one', async () => {
  const address = await startPlanet();
  const { repository, key } = await createProject(address, 'history-song');
  await send(address, 'PUT', '/edit', {
    repoName: repository,
    key,
    projectData: 'dHdv',
    commitMessage: 'Second tune',
  });

  const { body: commits } = await send(address, 'GET', `/commitHistory?repoName=${repository}`);
  const messages = listOf(commits).map((commit) => fieldOf(fieldOf(commit, 'commit'), 'message'));
  const firstSha = String(fieldOf(listOf(commits).at(-1), 'sha'));
  const { body: oldSave } = await send(
    address,
    'GET',
    `/getProjectDataAtCommit?repoName=${repository}&sha=${firstSha}`,
  );

  expect(messages[0]).toBe('Second tune');
  expect(oldSave).toBe('b25l');
});

test('getProjectData gives the newest save', async () => {
  const address = await startPlanet();
  const { repository } = await createProject(address, 'data-song');

  const { body } = await send(address, 'GET', `/getProjectData?repoName=${repository}`);

  expect(body).toEqual({ content: 'b25l' });
});

test('thumbnail and download give the picture and a zip file', async () => {
  const address = await startPlanet();
  const { repository } = await createProject(address, 'picture-song');

  const picture = await fetch(`${address}/thumbnail/${repository}`);
  const zip = await fetch(`${address}/download/${repository}`);

  expect(picture.headers.get('content-type')).toBe('image/png');
  expect(Buffer.from(await picture.arrayBuffer())).toEqual(PNG);
  expect(zip.headers.get('content-type')).toBe('application/zip');
  expect(
    Buffer.from(await zip.arrayBuffer())
      .subarray(0, 2)
      .toString(),
  ).toBe('PK');
});

test('forkHistory copies every commit, plus one with the new owner key', async () => {
  const address = await startPlanet();
  const { repository } = await createProject(address, 'old-song');

  const { status, body } = await send(address, 'POST', '/forkHistory', { sourceRepo: repository });
  const forkName = String(fieldOf(body, 'repoName'));
  const { body: commits } = await send(address, 'GET', `/commitHistory?repoName=${forkName}`);

  expect(status).toBe(200);
  expect(fieldOf(body, 'projectData')).toBe('b25l');
  const messages = listOf(commits).map((commit) => fieldOf(fieldOf(commit, 'commit'), 'message'));
  expect(messages[0]).toBe('Update metaData.json with new hashedKey');
  expect(messages).toContain('Add projectData.json');
});

test('a fork can send its changed save back as a pull request, which openPR lists', async () => {
  const address = await startPlanet();
  const { repository } = await createProject(address, 'pr-source');
  const { body: fork } = await send(address, 'POST', '/fork', { repositoryName: repository });

  const { status, body } = await send(address, 'POST', '/create-pr', {
    forkRepo: String(fieldOf(fork, 'repoName')),
    key: String(fieldOf(fork, 'key')),
    updatedProjectData: 'bmV3',
  });
  const { body: pulls } = await send(address, 'GET', `/openPR?repo=${repository}`);

  expect(status).toBe(200);
  expect(String(fieldOf(body, 'prUrl'))).toMatch(/\/local-github\/local\/pr-source\/pull\/1$/);
  expect(pulls).toMatchObject([{ projectData: 'bmV3' }]);
});

test('createBranch makes a branch from main', async () => {
  const address = await startPlanet();
  const { repository, key } = await createProject(address, 'branch-song');

  const { status, body } = await send(address, 'POST', '/createBranch', {
    repoName: repository,
    key,
    branchName: 'idea',
  });

  expect(status).toBe(200);
  expect(body).toMatchObject({ success: true, branch: { branchName: 'idea' } });
});
