import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { getDb } from '../../git-planet/lib/db.ts';
import { hashKey } from '../../git-planet/lib/hash.ts';
import {
  deleteAccount,
  findAccountId,
  listAccounts,
} from '../../git-planet/services/delete-account.ts';
import { fieldOf } from '../../json.ts';
import { useTemporaryLocalGithub } from './local-folder.ts';
import { send, sendAs, startPlanet } from './planet-server.ts';

const folder = useTemporaryLocalGithub();
const KEY = 'the-old-owner-key';

/** A project the way Planet made them before accounts: with an owner key, and no owner. */
async function makeOldProject(address: string, repoName: string): Promise<void> {
  await send(address, 'POST', '/create', { repoName, projectData: 'b25l' });
  getDb().prepare('DELETE FROM project_owners WHERE repoName = ?').run(repoName);
  getDb()
    .prepare("UPDATE projects SET hashedKey = ?, creatorName = '' WHERE repoName = ?")
    .run(hashKey(KEY), repoName);
}

const show = (repoName: string, key?: string) => ({ repoName, visible: true, key });

test('making or remixing a project needs an account', async () => {
  const address = await startPlanet();
  const nobody = sendAs(null);

  expect((await nobody(address, 'POST', '/create', { projectData: 'b25l' })).status).toBe(401);
  expect((await nobody(address, 'POST', '/fork', { repositoryName: 'x' })).status).toBe(401);
  expect((await nobody(address, 'POST', '/forkHistory', { sourceRepo: 'x' })).status).toBe(401);
  expect((await nobody(address, 'GET', '/mine')).status).toBe(401);
});

test('a project says its maker from the account, whatever the call says', async () => {
  const address = await startPlanet();
  await send(address, 'POST', '/create', {
    repoName: 'signed-song',
    projectData: 'b25l',
    creatorName: 'ben',
    maker: 'ben',
  });
  await send(address, 'PUT', '/toggleVisibility', show('signed-song'));

  const { body } = await sendAs(null)(address, 'GET', '/search?q=signed-song');

  expect(body).toMatchObject({ data: [{ maker: 'ana', creatorName: 'ana' }] });
  expect(JSON.stringify(body)).not.toContain('accountId');
});

test('a project from before accounts opens with its key, until its maker claims it', async () => {
  const address = await startPlanet();
  await makeOldProject(address, 'old-song');
  const toggle = (who: string | null, key?: string) =>
    sendAs(who)(address, 'PUT', '/toggleVisibility', show('old-song', key));
  const claim = (who: string, key: string) =>
    sendAs(who)(address, 'POST', '/claim', { repoName: 'old-song', key });

  expect((await toggle(null, KEY)).status).toBe(200);
  expect((await toggle('ben')).status).toBe(403);
  expect((await claim('ben', 'a wrong key')).status).toBe(403);
  expect((await claim('ana', KEY)).status).toBe(200);
  // Asked again, as after an answer that got lost.
  expect((await claim('ana', KEY)).status).toBe(200);

  expect((await claim('ben', KEY)).status).toBe(403);
  expect((await toggle(null, KEY)).status).toBe(401);
  expect((await toggle('ben', KEY)).status).toBe(403);
  expect((await toggle('ana')).status).toBe(200);
  const { body } = await send(address, 'GET', '/search?q=old-song');
  expect(body).toMatchObject({ data: [{ maker: 'ana' }] });
});

test('a project with no key and no owner is nobody’s, not everybody’s', async () => {
  const address = await startPlanet();
  getDb().prepare("INSERT INTO projects (repoName) VALUES ('keyless')").run();

  for (const key of ['', undefined]) {
    const { status } = await send(address, 'PUT', '/toggleVisibility', show('keyless', key));
    expect(status).toBe(403);
    expect((await send(address, 'POST', '/claim', { repoName: 'keyless', key })).status).toBe(403);
  }
});

test('a name with other capitals does not open a claimed project with its old key', async () => {
  const address = await startPlanet();
  await makeOldProject(address, 'case-song');
  await send(address, 'POST', '/claim', { repoName: 'case-song', key: KEY });

  // Some computers find the same folder for both names.
  const edit = { repoName: 'Case-Song', key: KEY, projectData: 'dHdv', commitMessage: 'x' };

  expect((await sendAs('ben')(address, 'PUT', '/edit', edit)).status).toBe(404);
});

test('my projects have the hidden ones too, and a maker page only the published ones', async () => {
  const address = await startPlanet();
  const cleo = sendAs('cleo');
  const named = (list: unknown) =>
    (fieldOf(list, 'data') as unknown[]).map((row) => fieldOf(row, 'repoName'));
  await cleo(address, 'POST', '/create', { repoName: 'cleo-shown', projectData: 'b25l' });
  await cleo(address, 'PUT', '/toggleVisibility', show('cleo-shown'));
  const fork = await cleo(address, 'POST', '/fork', { repositoryName: 'cleo-shown' });
  const forkName = String(fieldOf(fork.body, 'repoName'));

  const mine = (await cleo(address, 'GET', '/mine')).body;

  expect(named(mine).sort()).toEqual(['cleo-shown', forkName].sort());
  expect(fieldOf(mine, 'data')).toContainEqual(
    expect.objectContaining({ repoName: forkName, remixedFrom: 'cleo-shown', visible: 0 }),
  );
  const seen = (await sendAs(null)(address, 'GET', '/maker/Cleo')).body;
  expect(named(seen)).toEqual(['cleo-shown']);
  expect(named((await send(address, 'GET', '/maker/nobody-here')).body)).toEqual([]);
  expect(named((await send(address, 'GET', '/search?q=cleo')).body)).toEqual(['cleo-shown']);
});

test('my projects tell the title of what I remixed only while it is shared', async () => {
  const address = await startPlanet();
  const project = { repoName: 'ana-tune', projectData: 'b25l', projectName: 'Secret party' };
  await send(address, 'POST', '/create', project);
  await send(address, 'PUT', '/toggleVisibility', show('ana-tune'));
  const eli = sendAs('eli');
  await eli(address, 'POST', '/fork', { repositoryName: 'ana-tune' });
  const titles = async () =>
    (fieldOf((await eli(address, 'GET', '/mine')).body, 'data') as unknown[]).map((row) =>
      fieldOf(row, 'remixedTitle'),
    );

  expect(await titles()).toEqual(['Secret party']);
  await send(address, 'PUT', '/toggleVisibility', { repoName: 'ana-tune', visible: false });
  expect(await titles()).toEqual(['']);
});

test('deleting an account takes its projects and sessions with it, and nobody else’s', async () => {
  const address = await startPlanet();
  const dan = sendAs('dan');
  await dan(address, 'POST', '/create', { repoName: 'dan-song', projectData: 'b25l' });
  await send(address, 'POST', '/create', { repoName: 'ana-song', projectData: 'b25l' });
  const repo = (name: string) => existsSync(join(folder, 'repos', 'local', name));
  expect(listAccounts()).toContainEqual(expect.objectContaining({ username: 'dan', projects: 1 }));

  await deleteAccount(findAccountId('dan') ?? 0);

  expect(findAccountId('dan')).toBeUndefined();
  expect([repo('dan-song'), repo('ana-song')]).toEqual([false, true]);
  const left = getDb().prepare("SELECT repoName FROM projects WHERE repoName = 'dan-song'").all();
  expect(left).toEqual([]);
});
