import { relative } from 'node:path';
import { expect, test, vi } from 'vitest';
import { fieldOf } from '../../json.ts';
import { shareOnPlanet, useTemporaryLocalGithub } from './local-folder.ts';
import { send, startPlanet } from './planet-server.ts';
import { asDataUrl, pngOfSize } from './sample-pictures.ts';
import { signedInAs } from './test-accounts.ts';

// No mocks: the git routes run end to end against the local stand-in for GitHub.
const folder = useTemporaryLocalGithub();

const listOf = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const PNG = pngOfSize(240, 180);

async function createProject(address: string, repoName: string) {
  const { body } = await send(address, 'POST', '/create', {
    repoName,
    projectData: 'b25l',
    thumbnail: asDataUrl(PNG),
  });
  return { repository: String(fieldOf(body, 'repository')) };
}

test('commitHistory lists each change, and getProjectDataAtCommit gives the save at an old one', async () => {
  const address = await startPlanet();
  const { repository } = await createProject(address, 'history-song');
  await send(address, 'PUT', '/edit', {
    repoName: repository,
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
  shareOnPlanet(repository);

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

test('a remix starts with the picture of the project it copies', async () => {
  const address = await startPlanet();
  const { repository } = await createProject(address, 'painted-song');

  const { body: fork } = await send(address, 'POST', '/fork', { repositoryName: repository });
  const picture = await fetch(`${address}/thumbnail/${String(fieldOf(fork, 'repoName'))}`, {
    headers: signedInAs('ana'),
  });

  expect(Buffer.from(await picture.arrayBuffer())).toEqual(PNG);
});

test('a project shared again with no picture shows none, not its old one', async () => {
  const address = await startPlanet();
  const { repository } = await createProject(address, 'bare-song');

  await send(address, 'POST', '/publish', { repoName: repository, thumbnail: null });

  expect((await fetch(`${address}/thumbnail/${repository}`)).status).toBe(404);
});

test('forkHistory copies every commit, plus one that says where it came from', async () => {
  const address = await startPlanet();
  const { repository } = await createProject(address, 'old-song');

  const { status, body } = await send(address, 'POST', '/forkHistory', { sourceRepo: repository });
  const forkName = String(fieldOf(body, 'repoName'));
  const { body: commits } = await send(address, 'GET', `/commitHistory?repoName=${forkName}`);

  expect(status).toBe(200);
  // The same encoding as /fork: the repo's JSON, URI-encoded, as base64.
  expect(atob(String(fieldOf(body, 'projectData')))).toBe(encodeURIComponent('"b25l"'));
  const messages = listOf(commits).map((commit) => fieldOf(fieldOf(commit, 'commit'), 'message'));
  expect(messages[0]).toBe('Update metaData.json for the new copy');
  expect(messages).toContain('Add projectData.json');
});

test('forkHistory works when the folder of the repos is given from where the server runs', async () => {
  const address = await startPlanet();
  vi.stubEnv('LOCAL_GITHUB_DIR', relative(process.cwd(), folder));
  const { repository } = await createProject(address, 'near-song');

  const { status } = await send(address, 'POST', '/forkHistory', { sourceRepo: repository });

  vi.stubEnv('LOCAL_GITHUB_DIR', folder);
  expect(status).toBe(200);
});

test('a fork can send its changed save back as a pull request, which openPR lists', async () => {
  const address = await startPlanet();
  const { repository } = await createProject(address, 'pr-source');
  const { body: fork } = await send(address, 'POST', '/fork', { repositoryName: repository });

  const { status, body } = await send(address, 'POST', '/create-pr', {
    forkRepo: String(fieldOf(fork, 'repoName')),
    updatedProjectData: 'bmV3',
  });
  const { body: pulls } = await send(address, 'GET', `/openPR?repo=${repository}`);

  expect(status).toBe(200);
  expect(String(fieldOf(body, 'prUrl'))).toMatch(/\/local-github\/local\/pr-source\/pull\/1$/);
  expect(pulls).toMatchObject([{ projectData: 'bmV3' }]);
});

test('createBranch makes a branch from main', async () => {
  const address = await startPlanet();
  const { repository } = await createProject(address, 'branch-song');

  const { status, body } = await send(address, 'POST', '/createBranch', {
    repoName: repository,
    branchName: 'idea',
  });

  expect(status).toBe(200);
  expect(body).toMatchObject({ success: true, branch: { branchName: 'idea' } });
});
