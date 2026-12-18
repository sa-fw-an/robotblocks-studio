// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { makeToolWindowStandIn } from '@rbs/kernel';
import type { FeatureCheck } from '../../server-check/services';
import type { PieceButtonState } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { findPlanet } from '../planet-state';
import contents from '../main';
import { PlanetTool } from '../tools/planet-tool';
import { watchPlanet } from '../watch-planet';
import { ADDRESS } from './show-planet';
import { startPlanet } from './start-planet';

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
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

test('the tool opens the Planet page and closes its own window', async () => {
  const kernel = await startPlanet({ isOn: true, address: ADDRESS });
  const api = kernel.apiFor('planet');
  const close = vi.fn();
  const toolWindow = { ...makeToolWindowStandIn(), close };

  render(<PlanetTool api={api} toolWindow={toolWindow} />);

  expect(findPlanet(api).readShown()).toBe('explore');
  expect(close).toHaveBeenCalled();
});

test('a Home tile opens Planet at Explore', async () => {
  const kernel = await startPlanet({ isOn: true, address: ADDRESS });
  const api = kernel.apiFor('planet');
  const tile = contents.pieces?.find((piece) => piece.space === 'home');

  tile?.act?.(api);

  expect(tile?.label).toBe('planet.home.title');
  expect(findPlanet(api).readShown()).toBe('explore');
});
