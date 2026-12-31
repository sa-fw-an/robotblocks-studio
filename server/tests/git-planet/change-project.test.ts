import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { getDb } from '../../git-planet/lib/db.ts';
import { fieldOf } from '../../json.ts';
import { shareOnPlanet, useTemporaryLocalGithub } from './local-folder.ts';
import { moveTimeOn, send, sendAs, startPlanet } from './planet-server.ts';

const folder = useTemporaryLocalGithub();

const make = (address: string, repoName: string) =>
  send(address, 'POST', '/create', { repoName, projectData: 'b25l', description: 'Old words' });

function rowOf(repoName: string) {
  return getDb()
    .prepare('SELECT projectName, description, theme, visible FROM projects WHERE repoName = ?')
    .get(repoName);
}

test('the owner changes the words of a project, can clear them, and it stays hidden', async () => {
  const address = await startPlanet();
  await make(address, 'plain-song');
  const words = { projectName: ' New name ', description: ' ', tags: ['calm', 'loop'] };

  const { status } = await send(address, 'PUT', '/details', { repoName: 'plain-song', ...words });

  expect(status).toBe(200);
  expect(rowOf('plain-song')).toMatchObject({
    projectName: 'New name',
    description: '',
    theme: 'calm,loop',
    visible: 0,
  });
});

test('a project must keep a name', async () => {
  const address = await startPlanet();
  await make(address, 'named-song');
  const words = { repoName: 'named-song', projectName: ' ', description: 'x', tags: [] };

  expect((await send(address, 'PUT', '/details', words)).status).toBe(400);
  expect(rowOf('named-song')).toMatchObject({ description: 'Old words' });
});

test('only the owner can change or delete a project', async () => {
  const address = await startPlanet();
  await make(address, 'my-own-song');
  const body = { repoName: 'my-own-song', projectName: 'Mine now', description: '', tags: [] };

  for (const [who, status] of [
    ['ben', 403],
    [null, 401],
  ] as const) {
    expect((await sendAs(who)(address, 'PUT', '/details', body)).status).toBe(status);
    expect((await sendAs(who)(address, 'POST', '/delete', body)).status).toBe(status);
  }
  expect(rowOf('my-own-song')).toMatchObject({ projectName: 'my-own-song' });
});

test('deleting takes the project and its repo away, and leaves a remix', async () => {
  const address = await startPlanet();
  await make(address, 'gone-song');
  shareOnPlanet('gone-song');
  const remix = await sendAs('ben')(address, 'POST', '/fork', { repositoryName: 'gone-song' });
  const remixName = String(fieldOf(remix.body, 'repoName'));

  expect(existsSync(join(folder, 'repos', 'local', 'gone-song'))).toBe(true);

  const { status } = await send(address, 'POST', '/delete', { repoName: 'gone-song' });

  expect(status).toBe(200);
  expect(rowOf('gone-song')).toBeUndefined();
  expect(existsSync(join(folder, 'repos', 'local', 'gone-song'))).toBe(false);
  const save = await sendAs('ben')(address, 'GET', `/getProjectData?repoName=${remixName}`);
  expect(save.status).toBe(200);
  expect((await send(address, 'GET', '/getProjectData?repoName=gone-song')).status).toBe(404);
});

test('nobody gets the name of a deleted project, so its old links open nothing', async () => {
  const address = await startPlanet();
  await make(address, 'famous-song');
  await send(address, 'POST', '/delete', { repoName: 'famous-song' });

  const { body } = await sendAs('ben')(address, 'POST', '/create', {
    repoName: 'Famous-song',
    projectData: 'dHdv',
  });

  expect(fieldOf(body, 'repository')).toMatch(/^Famous-song-.{36}$/);
});

test('a project without tags adds none to the tags people choose from', async () => {
  const address = await startPlanet();
  await make(address, 'untagged-song');
  await send(address, 'POST', '/publish', { repoName: 'untagged-song' });
  moveTimeOn();

  const { body } = await send(address, 'GET', '/tagManifest');

  expect(body).toEqual({ success: true, data: {} });
});

test.each([
  ['/fork', 'repositoryName'],
  ['/forkHistory', 'sourceRepo'],
])('a remix by %s gets the description as its owner changed it', async (path, field) => {
  const address = await startPlanet();
  await make(address, 'edited-song');
  shareOnPlanet('edited-song');
  const words = { projectName: 'Edited', description: 'New words', tags: [] };
  await send(address, 'PUT', '/details', { repoName: 'edited-song', ...words });

  const remix = await sendAs('ben')(address, 'POST', path, { [field]: 'edited-song' });

  expect(fieldOf(remix.body, 'description')).toBe('New words');
  expect(rowOf(String(fieldOf(remix.body, 'repoName')))).toMatchObject({
    description: 'New words',
  });
});

test('remixing a deleted project, or offering it changes, says it is not there', async () => {
  const address = await startPlanet();
  await make(address, 'left-song');
  shareOnPlanet('left-song');
  const ben = sendAs('ben');
  const remix = await ben(address, 'POST', '/fork', { repositoryName: 'left-song' });
  await send(address, 'POST', '/delete', { repoName: 'left-song' });

  const offer = { forkRepo: fieldOf(remix.body, 'repoName'), updatedProjectData: 'b25l' };
  expect((await ben(address, 'POST', '/create-pr', offer)).status).toBe(404);
  expect((await ben(address, 'POST', '/fork', { repositoryName: 'left-song' })).status).toBe(404);
  expect((await ben(address, 'POST', '/forkHistory', { sourceRepo: 'left-song' })).status).toBe(
    404,
  );
});

test('saving answers the sha of the version it made', async () => {
  const address = await startPlanet();
  await make(address, 'saved-song');
  const edit = { repoName: 'saved-song', projectData: 'dHdv', commitMessage: 'Faster' };

  const saved = await send(address, 'PUT', '/edit', edit);

  const { body: commits } = await send(address, 'GET', '/commitHistory?repoName=saved-song');
  expect(Array.isArray(commits) && fieldOf(commits[0], 'sha')).toBe(fieldOf(saved.body, 'sha'));
});

test('a project tracked without a description has none', async () => {
  const address = await startPlanet();
  await send(address, 'POST', '/create', { repoName: 'wordless', projectData: 'b25l' });

  expect(rowOf('wordless')).toMatchObject({ description: '' });
});

test('two people whose projects have the same name get two links', async () => {
  const address = await startPlanet();
  const first = await make(address, 'Heart-and-soul');
  const body = { repoName: 'Heart-and-soul', projectData: 'dHdv' };
  const second = await sendAs('ben')(address, 'POST', '/create', body);

  expect(fieldOf(first.body, 'repository')).toBe('Heart-and-soul');
  expect(String(fieldOf(second.body, 'repository'))).toMatch(/^Heart-and-soul-.{36}$/);
});

const readsOf = (repo: string, sha: string) => [
  `/getProjectData?repoName=${repo}`,
  `/getProjectDataAtCommit?repoName=${repo}&sha=${sha}`,
  `/commitHistory?repoName=${repo}`,
  `/openPR?repo=${repo}`,
  `/thumbnail/${repo}`,
  `/download/${repo}`,
];

test('once a shared project is removed, its link and its versions open for nobody but its owner', async () => {
  const address = await startPlanet();
  await make(address, 'taken-back');
  const turn = (visible: boolean) =>
    send(address, 'PUT', '/toggleVisibility', { repoName: 'taken-back', visible });
  const path = '/getProjectData?repoName=taken-back';
  await turn(true);
  expect((await sendAs(null)(address, 'GET', path)).status).toBe(200);

  await turn(false);

  for (const read of readsOf('taken-back', 'main')) {
    for (const who of ['ben', null]) {
      const refused = await sendAs(who)(address, 'GET', read);
      expect(refused, read).toEqual({ status: 404, body: { error: 'not-shared' } });
    }
  }
  expect((await send(address, 'GET', path)).status).toBe(200);
});

test.each([
  ['/fork', 'repositoryName'],
  ['/forkHistory', 'sourceRepo'],
])('%s copies no hidden project of someone else', async (path, field) => {
  const address = await startPlanet();
  await make(address, `private-${field}`);

  const { status, body } = await sendAs('ben')(address, 'POST', path, {
    [field]: `private-${field}`,
  });

  expect({ status, body }).toEqual({ status: 404, body: { error: 'not-shared' } });
});

test('a hidden project is not reached by its name in other capitals', async () => {
  const address = await startPlanet();
  await make(address, 'quiet-song');

  const { status } = await sendAs(null)(address, 'GET', '/getProjectData?repoName=Quiet-Song');

  expect(status).toBe(404);
});

test('a project sent again after a lost answer is made only once, and never answers someone else', async () => {
  const address = await startPlanet();
  const body = { repoName: 'sent-twice', projectData: 'b25l', sendId: 'send1' };

  const first = await send(address, 'POST', '/create', body);
  const second = await send(address, 'POST', '/create', body);

  expect(second).toEqual(first);
  const { count } = getDb()
    .prepare("SELECT COUNT(*) AS count FROM projects WHERE repoName LIKE 'sent-twice%'")
    .get() ?? { count: 0 };
  expect(count).toBe(1);
  const other = await sendAs('ben')(address, 'POST', '/create', body);
  expect(other.body).not.toEqual(first.body);
});

test('deleting a project leaves nothing of its saves, and a late second try makes a new one', async () => {
  const address = await startPlanet();
  const body = { repoName: 'secret-name', projectData: 'b25l', sendId: 'send4' };
  await send(address, 'POST', '/create', body);
  const edit = { ...body, commitMessage: 'A', sendId: 'send5' };
  await send(address, 'PUT', '/edit', edit);

  await send(address, 'POST', '/delete', { repoName: 'secret-name' });

  const left = getDb()
    .prepare("SELECT * FROM sent_saves WHERE sendKey || answer LIKE '%secret-name%'")
    .all();
  expect(left).toEqual([]);
  const { body: again } = await send(address, 'POST', '/create', body);
  expect(rowOf(String(fieldOf(again, 'repository')))).toBeDefined();
});

test('a moment sent twice, even at the same time, is saved only once', async () => {
  const address = await startPlanet();
  await make(address, 'one-moment');
  const edit = { repoName: 'one-moment', projectData: 'dHdv', commitMessage: 'A', sendId: 'send2' };

  const [first, second] = await Promise.all([
    send(address, 'PUT', '/edit', edit),
    send(address, 'PUT', '/edit', edit),
  ]);
  const third = await send(address, 'PUT', '/edit', edit);

  expect([second, third]).toEqual([first, first]);
  const { body: commits } = await send(address, 'GET', '/commitHistory?repoName=one-moment');
  const messages = JSON.stringify(commits).match(/"message":"A"/g);
  expect(messages).toHaveLength(1);
});

test('a save that failed can be sent again with the same id', async () => {
  const address = await startPlanet();
  const edit = { repoName: 'late-song', projectData: 'dHdv', commitMessage: 'A', sendId: 'send3' };
  const early = await send(address, 'PUT', '/edit', edit);
  await make(address, 'late-song');

  const again = await send(address, 'PUT', '/edit', edit);

  expect([early.status, again.status]).toEqual([404, 200]);
});
