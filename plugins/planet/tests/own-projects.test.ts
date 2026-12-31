// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from 'vitest';
import type { ServerCheckService } from '../../server-check/services';
import { bringOwnProjects } from '../own-projects';
import { myProjects } from '../planet-memory';
import { findPlanet } from '../planet-state';
import { ADDRESS, ROW, SIGNED_IN, TRACKED, fakeServer, storeMemory } from './show-planet';
import type { Answer } from './show-planet';
import { startPlanet } from './start-planet';

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

const SERVER: ServerCheckService = {
  checkFeature: () => Promise.resolve({ isOn: true, address: ADDRESS }),
  watchFeature: () => () => undefined,
  whyOff: (reason) => reason,
  call: () => Promise.resolve({ isOk: false, error: 'no-answer' }),
};
const OLD = { ...TRACKED, account: null, ownerKey: 'secret' };
const MY_ROW = { ...ROW, maker: 'ana', remixedFrom: '' };

async function bringWith(mine: (typeof TRACKED | typeof OLD)[], answers: Record<string, Answer>) {
  storeMemory({ account: SIGNED_IN, mine });
  const calls = fakeServer(answers);
  const kernel = await startPlanet({ isOn: true, address: ADDRESS });
  const planet = findPlanet(kernel.apiFor('planet'));
  const brought = await bringOwnProjects({ server: SERVER, planet });
  return { calls, planet, brought };
}

test('a project with an owner key is claimed, still tracks the project here, and its key is forgotten', async () => {
  const { calls, planet, brought } = await bringWith([OLD], {
    '/claim': { success: true },
    '/mine': { data: [{ ...MY_ROW, repoName: 'my-tune' }] },
  });

  expect(brought).toEqual({ isOk: true, value: 1 });
  expect(calls[0]).toMatchObject({
    path: '/claim',
    body: { repoName: 'my-tune', key: 'secret' },
    token: 't1',
  });
  expect(planet.readMemory().mine).toMatchObject([
    { repoName: 'my-tune', account: 'ana', ownerKey: null, project: 'p1' },
  ]);
});

test('a key the server did not take is kept for the next time', async () => {
  const { planet, brought } = await bringWith([OLD], {
    '/claim': { status: 503, json: { error: 'busy' } },
    '/mine': { data: [] },
  });

  expect(brought).toEqual({ isOk: true, value: 0 });
  expect(planet.readMemory().mine).toMatchObject([{ account: null, ownerKey: 'secret' }]);
});

test('projects made on another device come in, and one no longer on Planet goes', async () => {
  const { planet } = await bringWith([TRACKED], {
    '/mine': {
      data: [{ ...MY_ROW, visible: 0, remixedFrom: 'sun-song', remixedTitle: 'Sun song' }],
    },
  });

  expect(planet.readMemory().mine).toMatchObject([
    {
      repoName: 'rain-song',
      title: 'Rain song',
      isShown: false,
      project: null,
      remixedFrom: { repoName: 'sun-song', title: 'Sun song' },
    },
  ]);
});

test('when the list can not be read, the projects kept here stay', async () => {
  const { planet, brought } = await bringWith([TRACKED], {});

  expect(brought.isOk).toBe(false);
  expect(myProjects(planet.readMemory())).toEqual([TRACKED]);
});

test('a session the server ended is forgotten, but not whose it was or their projects', async () => {
  const { planet } = await bringWith([TRACKED], {
    '/mine': { status: 401, json: { error: 'sign-in' } },
  });

  expect(planet.readMemory().account).toEqual({ username: 'ana', token: null });
  expect(myProjects(planet.readMemory())).toEqual([TRACKED]);
});

test('a list that comes in after signing out brings no projects', async () => {
  storeMemory({ account: SIGNED_IN, mine: [] });
  fakeServer({ '/mine': { data: [MY_ROW] } });
  const kernel = await startPlanet({ isOn: true, address: ADDRESS });
  const planet = findPlanet(kernel.apiFor('planet'));

  const bringing = bringOwnProjects({ server: SERVER, planet });
  planet.remember((memory) => ({ ...memory, account: null }));
  await bringing;

  expect(planet.readMemory().mine).toEqual([]);
});
