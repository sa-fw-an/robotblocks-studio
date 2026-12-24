// @vitest-environment happy-dom
import { cleanup } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { ServerCheckService } from '../../server-check/services';
import { saveMomentTask } from '../tools/version-tasks';
import { SIGNED_IN, TRACKED, showPlanet, storeMemory } from './show-planet';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

test('a moment saved while a slow one is still going waits for it, so the newest stays the newest', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  const { api, planet } = await showPlanet({ shown: 'mine' });
  const kept: string[] = [];
  let letSlowOneArrive = (): void => undefined;
  const slowOne = new Promise<void>((resolve) => {
    letSlowOneArrive = resolve;
  });
  vi.stubGlobal('fetch', async (_url: string, options: { body: string }) => {
    const { commitMessage } = JSON.parse(options.body) as { commitMessage: string };
    if (commitMessage === 'First') await slowOne;
    kept.push(commitMessage);
    return Response.json({ sha: `sha of ${commitMessage}` });
  });
  const parts = { api, planet, server: api.services.get<ServerCheckService>('server-check') };

  const saves = [saveMomentTask(parts, 'First', TRACKED), saveMomentTask(parts, 'Second', TRACKED)];
  await new Promise((resolve) => setTimeout(resolve, 20));
  letSlowOneArrive();
  await Promise.all(saves);

  expect(kept).toEqual(['First', 'Second']);
  expect(planet.readMemory().mine[0]?.here).toBe('sha of Second');
});
