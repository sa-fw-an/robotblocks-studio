// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { makeToolWindowStandIn } from '@rbs/kernel';
import type { FeatureCheck } from '../../server-check/services';
import type { PieceButtonState } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { findPlanet } from '../planet-state';
import { PlanetTool } from '../tools/planet-tool';
import { watchPlanet } from '../watch-planet';
import { ADDRESS, storedMemory, storeMemory } from './show-planet';
import { startPlanet } from './start-planet';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

async function watchWith(check: FeatureCheck): Promise<PieceButtonState[]> {
  const kernel = await startPlanet(check);
  const shown: PieceButtonState[] = [];
  const stop = watchPlanet(kernel.apiFor('planet'), (state) => shown.push(state));
  await vi.waitFor(() => {
    expect(shown.length).toBeGreaterThan(1);
  });
  stop();
  return shown;
}

test('the globe is hidden while no server address is set', async () => {
  expect((await watchWith({ isOn: false, reason: 'noAddress' })).at(-1)).toEqual({
    kind: 'hidden',
  });
});

test('the globe is greyed, saying why, while the server does not answer', async () => {
  expect((await watchWith({ isOn: false, reason: 'noAnswer' })).at(-1)).toEqual({
    kind: 'greyed',
    why: 'off because noAnswer',
  });
});

test('the globe is ready when the server has Planet', async () => {
  expect((await watchWith({ isOn: true, address: ADDRESS })).at(-1)).toEqual({ kind: 'ready' });
});

test('the tool opens the Planet page, closes its window, and moves owner keys it kept before', async () => {
  storeMemory({ mine: [{ id: 'n2', title: 'Kept here', ownerKey: 'k2' }], remixOf: null });
  const kernel = await startPlanet({ isOn: true, address: ADDRESS });
  const api = kernel.apiFor('planet');
  const close = vi.fn();
  const save = vi.fn();
  const older = { mine: [{ id: 'n1', title: 'Kept in the tool', ownerKey: 'k1' }], remixOf: null };
  const toolWindow = { ...makeToolWindowStandIn(), saved: older, save, close };

  render(<PlanetTool api={api} toolWindow={toolWindow} />);

  expect(findPlanet(api).readShown()).toBe('explore');
  expect(close).toHaveBeenCalled();
  expect(save).toHaveBeenCalledWith(null);
  expect(storedMemory()).toEqual({
    mine: [
      { id: 'n2', title: 'Kept here', ownerKey: 'k2', project: null },
      { id: 'n1', title: 'Kept in the tool', ownerKey: 'k1', project: null },
    ],
    remixOf: null,
  });
});
