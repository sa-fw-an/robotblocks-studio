import { randomBytes } from 'node:crypto';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, expect, test, vi } from 'vitest';
import { planet } from '../../routes/planet.ts';
import { useTemporaryLocalGithub } from './local-folder.ts';
import { send, startPlanet } from './planet-server.ts';

vi.stubEnv('SQLITE_PATH', ':memory:');
const folder = useTemporaryLocalGithub();
// Letters that don't get smaller when git packs them.
const ONE_MB = randomBytes(750_000).toString('base64');

afterEach(() => {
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

test('one caller may send only so much in a day, even when nothing is kept', async () => {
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
});

test('a storage limit that is not a number stops the server from starting', () => {
  vi.stubEnv('PLANET_STORAGE_MB', 'lots');

  expect(() => planet.makeRouter({ GIT_PLANET: 'on' })).toThrow('PLANET_STORAGE_MB');
});
