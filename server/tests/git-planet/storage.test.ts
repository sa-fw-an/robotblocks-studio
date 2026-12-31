import { randomBytes } from 'node:crypto';
import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, expect, test, vi } from 'vitest';
import { githubLocal } from '../../git-planet/lib/github-local.ts';
import { planet } from '../../routes/planet.ts';
import { shareOnPlanet, useTemporaryLocalGithub } from './local-folder.ts';
import { send, sendAs, startPlanet } from './planet-server.ts';

const folder = useTemporaryLocalGithub();
// Letters that don't get smaller when git packs them.
const ONE_MB = randomBytes(750_000).toString('base64');

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  // Test files share one process, so a limit left behind would reach the next one.
  vi.stubEnv('PLANET_STORAGE_MB', '');
  rmSync(join(folder, 'repos'), { recursive: true, force: true });
});

const create = (address: string, projectData: string) =>
  send(address, 'POST', '/create', { repoName: 'big-song', projectData });

test('a full Planet refuses new projects with 507, and takes them again once some are deleted', async () => {
  // Room for the 10 MB a new project may take, and a little more.
  vi.stubEnv('PLANET_STORAGE_MB', '11');
  const address = await startPlanet();
  const first = await create(address, ONE_MB);
  await create(address, ONE_MB);

  const refused = await create(address, 'b25l');
  rmSync(join(folder, 'repos'), { recursive: true, force: true });
  vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 61_000 });
  const taken = await create(address, 'b25l');

  expect(first.status).toBe(200);
  expect(refused).toEqual({ status: 507, body: { error: 'planet-full' } });
  expect(taken.status).toBe(200);
});

test('one account may send only so much in a day, even when nothing is kept, and others still can', async () => {
  vi.stubEnv('PLANET_STORAGE_MB', '2000');
  const address = await startPlanet();
  const statuses: number[] = [];
  // 9.99 MB each: 10 fit in the day's 100 MB, and leave less than the last, small one needs. The server hangs up
  // on the one it refuses, so a big one would sometimes still be on its way.
  const sizes = [...Array.from({ length: 10 }, () => 9_990_000), 150_000];
  for (const size of sizes) {
    const projectData = 'x'.repeat(size);
    statuses.push((await send(address, 'PUT', '/edit', { projectData })).status);
  }

  expect(statuses).toEqual([...Array.from({ length: 10 }, () => 400), 429]);
  const other = await sendAs('ben')(address, 'PUT', '/edit', { projectData: 'x'.repeat(150_000) });
  expect(other.status).toBe(400);
});

test.each([
  ['/fork', 'one-song', { repositoryName: 'one-song', sourceRepo: 'none' }],
  ['/forkHistory', 'two-song', { sourceRepo: 'two-song', repositoryName: 'none' }],
])(
  'a copy made by %s counts the project it copies for the day, whatever else is named',
  async (path, source, body) => {
    const address = await startPlanet();
    await send(address, 'POST', '/create', { repoName: source, projectData: 'b25l' });
    vi.spyOn(githubLocal, 'sizeOf').mockImplementation((repo) =>
      repo === source ? 45_000_000 : 0,
    );

    const statuses: number[] = [];
    for (let count = 0; count < 3; count += 1) {
      statuses.push((await send(address, 'POST', path, body)).status);
    }

    expect(statuses).toEqual([200, 200, 429]);
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 24 * 60 * 60 * 1000 });
    expect((await send(address, 'POST', path, body)).status).toBe(200);
  },
);

test('all accounts at one address together add at most 400 MB in a day', async () => {
  const address = await startPlanet();
  await send(address, 'POST', '/create', { repoName: 'class-song', projectData: 'b25l' });
  shareOnPlanet('class-song');
  vi.spyOn(githubLocal, 'sizeOf').mockImplementation((repo) =>
    repo === 'class-song' ? 99_000_000 : 0,
  );

  const statuses: number[] = [];
  for (const who of ['ben', 'cleo', 'dan', 'eli', 'fay']) {
    const copy = await sendAs(who)(address, 'POST', '/fork', { repositoryName: 'class-song' });
    statuses.push(copy.status);
  }

  expect(statuses).toEqual([200, 200, 200, 200, 429]);
});

test('a new project is not refused for the size of a deleted one with its name', async () => {
  const repoFolder = join(folder, 'repos', 'local', 'reused-name');
  await githubLocal.createRepo('reused-name', '');
  writeFileSync(join(repoFolder, 'big'), randomBytes(28_000_000));
  githubLocal.noteSize('reused-name');
  rmSync(repoFolder, { recursive: true });

  await expect(githubLocal.createRepo('reused-name', '')).resolves.toMatchObject({
    name: 'reused-name',
  });
});

test('a project that is full takes no more versions, and says so', async () => {
  const address = await startPlanet();
  await send(address, 'POST', '/create', { repoName: 'full-song', projectData: 'b25l' });
  writeFileSync(join(folder, 'repos', 'local', 'full-song', 'big'), randomBytes(35_000_000));
  githubLocal.noteSize('full-song');

  const edit = { repoName: 'full-song', projectData: 'dHdv', commitMessage: 'x' };

  expect(await send(address, 'PUT', '/edit', edit)).toEqual({
    status: 413,
    body: { error: 'project-full' },
  });
});

test('a storage limit that is not a number stops the server from starting', () => {
  vi.stubEnv('PLANET_STORAGE_MB', 'lots');

  expect(() => planet.makeRouter({ GIT_PLANET: 'on' })).toThrow('PLANET_STORAGE_MB');
});
