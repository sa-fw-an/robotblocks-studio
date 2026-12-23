import type { Request } from 'express';
import { afterEach, expect, test, vi } from 'vitest';
import { githubLocal } from '../../git-planet/lib/github-local.ts';
import { weighSent } from '../../git-planet/lib/weigh-save.ts';
import { useTemporaryLocalGithub } from './local-folder.ts';
import { send, startPlanet } from './planet-server.ts';
import { signedInAs } from './test-accounts.ts';

useTemporaryLocalGithub();
// Git takes its time over big saves when the computer is busy.
const SLOW = { timeout: 20_000 };
const BIG = 'x'.repeat(9_800_000);

afterEach(() => {
  vi.restoreAllMocks();
});

// Calls from a network address of its own, so each caller is someone else.
async function callAs(caller: string, url: string, body?: object, signal?: AbortSignal) {
  const response = await fetch(url, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      'content-type': 'application/json',
      'x-forwarded-for': caller,
      ...signedInAs('ana'),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  });
  await response.arrayBuffer();
  return response.status;
}

// Makes the work on every save last until `finish` is called, and counts how many are in work.
function holdSaves() {
  let finish = (): void => undefined;
  const isDone = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const createRepo = githubLocal.createRepo.bind(githubLocal);
  const slow = vi.spyOn(githubLocal, 'createRepo').mockImplementation(async (...repo) => {
    await isDone;
    return createRepo(...repo);
  });
  return { finish, countInWork: () => slow.mock.calls.length };
}

async function startWithBigSong() {
  const address = await startPlanet({ TRUST_PROXY: 'yes' });
  await send(address, 'POST', '/create', { repoName: 'big', projectData: BIG });
  await send(address, 'POST', '/create', { repoName: 'small', projectData: 'b25l' });
  return address;
}

test('only a few big saves are copied, made or opened at once, and the rest are told to try again', async () => {
  const address = await startWithBigSong();
  const { finish, countInWork } = holdSaves();
  const fork = (caller: string) => callAs(caller, `${address}/fork`, { repositoryName: 'big' });

  // Two from each caller fit, and four in all.
  const forks = ['10.0.0.1', '10.0.0.2', '10.0.0.3'].flatMap((caller) =>
    Array.from({ length: 5 }, () => fork(caller)),
  );
  await expect.poll(countInWork, SLOW).toBe(4);
  const others = [
    callAs('10.0.0.4', `${address}/create`, { repoName: 'new', projectData: BIG }),
    callAs('10.0.0.4', `${address}/getProjectData?repoName=big`),
    callAs('10.0.0.4', `${address}/getProjectDataAtCommit?repoName=big&sha=main`),
    callAs('10.0.0.4', `${address}/download/big`),
    callAs('10.0.0.4', `${address}/forkHistory`, { sourceRepo: 'big' }),
  ];
  // Each also names a small project, or none, in a field its route doesn't read.
  const disguised = [
    callAs('10.0.0.4', `${address}/getProjectData?repoName=big&sha=nope`),
    callAs('10.0.0.4', `${address}/download/big?repoName=small`),
    callAs('10.0.0.4', `${address}/download/big?sha=nope`),
    callAs('10.0.0.4', `${address}/forkHistory`, { sourceRepo: 'big', repositoryName: 'small' }),
  ];

  expect(await Promise.all(others)).toEqual([503, 503, 503, 503, 503]);
  expect(await Promise.all(disguised)).toEqual([503, 503, 503, 503]);
  // A small save still finds a place between the big ones.
  expect(await callAs('10.0.0.5', `${address}/getProjectData?repoName=small`)).toBe(200);
  finish();
  const statuses = await Promise.all(forks);
  expect(statuses.filter((status) => status === 200)).toHaveLength(4);
  expect(statuses.filter((status) => status === 503)).toHaveLength(11);
  expect(await callAs('10.0.0.4', `${address}/getProjectData?repoName=big`)).toBe(200);
}, 60_000);

test('an offer weighs as much as the save it offers, whatever else is in the body', () => {
  const body = { projectData: 'x', updatedProjectData: 'a longer save' };

  // Weighing reads only the body of a call.
  expect(weighSent('updatedProjectData')({ body } as Request)).toBe(13);
});

test('a caller who hangs up does not free the place of a save still in work', async () => {
  const address = await startWithBigSong();
  const { finish, countInWork } = holdSaves();
  const hangUp = new AbortController();
  const gone = ['10.0.0.1', '10.0.0.1', '10.0.0.2', '10.0.0.2'].map((caller) =>
    callAs(caller, `${address}/fork`, { repositoryName: 'big' }, hangUp.signal).catch(() => 'gone'),
  );
  await expect.poll(countInWork, SLOW).toBe(4);

  hangUp.abort();
  await Promise.all(gone);

  expect(await callAs('10.0.0.3', `${address}/getProjectData?repoName=big`)).toBe(503);
  finish();
  await expect
    .poll(() => callAs('10.0.0.3', `${address}/getProjectData?repoName=big`), SLOW)
    .toBe(200);
}, 60_000);
