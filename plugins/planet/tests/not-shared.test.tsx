// @vitest-environment happy-dom
import { cleanup } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { ServerCheckService } from '../../server-check/services';
import { openTask } from '../tools/explore-tasks';
import { SIGNED_IN, fakeServer, showPlanet, storeMemory } from './show-planet';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

const SONG = { repoName: 'song', title: 'Song' };

test('opening a project that is not shared says so', async () => {
  storeMemory({ account: null, mine: [] });
  const { api, planet } = await showPlanet();
  fakeServer({ '/getProjectData': { status: 404, json: { error: 'not-shared' } } });

  const problem = await openTask(
    { api, planet, server: api.services.get<ServerCheckService>('server-check') },
    SONG,
  );

  expect(api.text.find(problem)).toBe(
    "This project isn't shared on Planet, so only its maker can open it.",
  );
});

test('opening a project sends the token, so its maker can open one that is not shared', async () => {
  storeMemory({ account: SIGNED_IN, mine: [] });
  const { api, planet } = await showPlanet();
  const calls = fakeServer({ '/getProjectData': { status: 404, json: {} } });

  await openTask(
    { api, planet, server: api.services.get<ServerCheckService>('server-check') },
    SONG,
  );

  expect(calls.find((call) => call.path.startsWith('/getProjectData'))?.token).toBe(
    SIGNED_IN.token,
  );
});
