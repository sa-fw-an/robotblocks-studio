import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { expect, test, vi } from 'vitest';
import { readPicture } from '../../git-planet/lib/picture-check.ts';
import { deleteProject } from '../../git-planet/services/moderate.ts';
import { fieldOf } from '../../json.ts';
import { useTemporaryLocalGithub } from './local-folder.ts';
import { send, sendAs, startPlanet } from './planet-server.ts';
import { asDataUrl, pngOfSize } from './sample-pictures.ts';
import { signedInAs } from './test-accounts.ts';

// No mocks: a stranger's calls run end to end against the local stand-in for GitHub.
vi.stubEnv('SQLITE_PATH', ':memory:');
const folder = useTemporaryLocalGithub();
const repos = join(folder, 'repos', 'local');

async function createProject(address: string, more: object) {
  const { status, body } = await send(address, 'POST', '/create', { projectData: 'b25l', ...more });
  return { status, repoName: String(fieldOf(body, 'repository')) };
}

test.each(['../../escape', '..', '--upload-pack=touch x', '/etc/passwd', 'a\0b'])(
  'a project named %j stays one folder among the repos',
  async (repoName) => {
    const address = await startPlanet();
    const before = existsSync(repos) ? readdirSync(repos) : [];

    const made = await createProject(address, { repoName });

    const added = readdirSync(repos).filter((name) => !before.includes(name));
    expect(added.length).toBeLessThanOrEqual(1);
    if (made.status === 200) expect(added).toEqual([made.repoName]);
    expect(readdirSync(folder)).toEqual(['repos']);
  },
);

test('a commit message that looks like a git option is only words', async () => {
  const address = await startPlanet();
  const { repoName } = await createProject(address, { repoName: 'option-song' });

  const commitMessage = '--amend; $(touch pwned)';
  await send(address, 'PUT', '/edit', { repoName, projectData: 'dHdv', commitMessage });

  const { body } = await send(address, 'GET', `/commitHistory?repoName=${repoName}`);
  expect(JSON.stringify(body)).toContain(commitMessage);
});

test.each(['--output=x', ':/Add', 'main^{/Add}', 'HEAD@{1}'])(
  'a version named %j is refused before git sees it',
  async (sha) => {
    const address = await startPlanet();
    const { repoName } = await createProject(address, { repoName: 'version-song' });
    const query = new URLSearchParams({ repoName, sha }).toString();

    const { status } = await send(address, 'GET', `/getProjectDataAtCommit?${query}`);

    expect(status).toBe(500);
  },
);

test("a branch, and an offer from a remix, need the project's owner", async () => {
  const address = await startPlanet();
  const victim = await createProject(address, { repoName: 'victim-song' });
  const branch = { repoName: victim.repoName, branchName: 'mine' };
  const offer = { forkRepo: victim.repoName, updatedProjectData: 'bmV3' };

  expect((await sendAs('ben')(address, 'POST', '/createBranch', branch)).status).toBe(403);
  expect((await sendAs('ben')(address, 'POST', '/create-pr', offer)).status).toBe(403);
  expect((await sendAs(null)(address, 'POST', '/createBranch', branch)).status).toBe(401);
  expect((await sendAs(null)(address, 'POST', '/create-pr', offer)).status).toBe(401);
});

test('a text longer than anyone types, or too many tags, gets 400', async () => {
  const address = await startPlanet();

  const long = await createProject(address, { projectName: 'x'.repeat(101) });
  const tags = Array.from({ length: 11 }, () => 'loop');
  const tagged = await send(address, 'POST', '/publish', { repoName: 'any', tags });

  expect(long.status).toBe(400);
  expect(tagged.status).toBe(400);
});

test('only a small PNG is kept as a picture', () => {
  const small = asDataUrl(pngOfSize(240, 180));

  expect(readPicture(small)).toBe(small.split(',')[1]);
  expect(readPicture(asDataUrl(pngOfSize(50_000, 50_000)))).toBeUndefined();
  expect(readPicture(asDataUrl(Buffer.from('<svg onload="alert(1)"/>')))).toBeUndefined();
  expect(readPicture(asDataUrl(pngOfSize(9, 9), 'image/svg+xml'))).toBeUndefined();
  const huge = Buffer.concat([pngOfSize(240, 180), Buffer.alloc(150_000)]);
  expect(readPicture(asDataUrl(huge))).toBeUndefined();
});

test('a remix of a remix keeps a name short enough for a folder', async () => {
  const address = await startPlanet();
  let { repoName } = await createProject(address, { repoName: 'x'.repeat(200) });

  for (let round = 0; round < 6; round += 1) {
    const { body } = await send(address, 'POST', '/fork', { repositoryName: repoName });
    repoName = String(fieldOf(body, 'repoName'));
  }

  expect(repoName).toMatch(/^fork-/);
  expect(repoName.length).toBeLessThan(200);
});

test('a save that is not one text is refused everywhere a save comes in', async () => {
  const address = await startPlanet();
  const { repoName } = await createProject(address, { repoName: 'text-song' });
  const parts = [{}, {}];

  const made = await createProject(address, { projectData: parts });
  const edit = { repoName, commitMessage: 'Parts', projectData: parts };
  const offer = { forkRepo: repoName, updatedProjectData: parts };

  expect(made.status).toBe(400);
  expect((await send(address, 'PUT', '/edit', edit)).status).toBe(400);
  expect((await send(address, 'POST', '/create-pr', offer)).status).toBe(400);
});

test('a packed body is refused by every route of Planet that reads one', async () => {
  const address = await startPlanet();
  const packed = gzipSync(JSON.stringify({ projectData: 'b25l' }));

  for (const path of ['/create', '/fork', '/forkHistory', '/create-pr', '/createBranch']) {
    const { status } = await fetch(`${address}${path}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'content-encoding': 'gzip',
        ...signedInAs('ana'),
      },
      body: packed,
    });
    expect(status, path).toBe(415);
  }
});

test('one IPv6 home is one caller for the hourly limits, whichever of its networks it calls from', async () => {
  const address = await startPlanet({ TRUST_PROXY: 'yes' });
  const report = async (caller: string) => {
    const headers = { 'content-type': 'application/json', 'x-forwarded-for': caller };
    return (await fetch(`${address}/report`, { method: 'POST', headers, body: '{}' })).status;
  };

  for (let network = 0; network < 5; network += 1) await report(`2001:db8:1:${network}::1`);

  expect(await report('2001:db8:1:ff::1')).toBe(429);
  expect(await report('2001:db8:1:100::1')).toBe(400);
});

test.each(['.git', '.GIT', '.git.git'])(
  "a project named like another's with %s on the end never takes its place",
  async (ending) => {
    const address = await startPlanet();
    const mine = await createProject(address, { repoName: 'taken-song' });
    const asThief = sendAs('thief');

    const asked = { repoName: `${mine.repoName}${ending}`, projectData: 'b25l' };
    const made = await asThief(address, 'POST', '/create', asked);

    expect(fieldOf(made.body, 'repository')).not.toBe(mine.repoName);
    const edit = { repoName: mine.repoName, projectData: 'dHdv', commitMessage: 'Two' };
    expect((await asThief(address, 'PUT', '/edit', edit)).status).toBe(403);
    expect((await send(address, 'PUT', '/edit', edit)).status).toBe(200);
  },
);

test.each(['.', '..', '.git', '...git', ' '])(
  'a project named %j gets a name whoever runs the server can delete',
  async (repoName) => {
    const address = await startPlanet();

    const made = await createProject(address, { repoName });

    expect(made.status).toBe(200);
    await deleteProject(made.repoName);
    expect(existsSync(join(repos, made.repoName))).toBe(false);
  },
);
