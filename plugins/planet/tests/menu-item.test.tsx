// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { makeToolWindowStandIn } from '@rbs/kernel';
import type { FeatureCheck } from '../../server-check/services';
import type { PieceButtonState, ServerConnection } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { findPlanet } from '../planet-state';
import contents from '../main';
import { PlanetTool } from '../tools/planet-tool';
import { watchPlanet } from '../watch-planet';
import { ADDRESS, LIST, fakeServer, showPlanet } from './show-planet';
import { startPlanet } from './start-planet';

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

async function watchWith(
  check: FeatureCheck,
  connection: ServerConnection = { kind: 'off' },
): Promise<PieceButtonState[]> {
  const kernel = await startPlanet(check);
  const shown: PieceButtonState[] = [];
  const api = kernel.apiFor('planet');
  const server = { ...api.server, connection: () => connection };
  const stop = watchPlanet({ ...api, server }, (state) => shown.push(state));
  await vi.waitFor(() => {
    expect(shown.length).toBeGreaterThan(1);
  });
  stop();
  return shown;
}

test.each(['noAddress', 'noAnswer', 'featureOff'] as const)(
  'Planet… is hidden when the server never offered it: %s',
  async (reason) => {
    expect((await watchWith({ isOn: false, reason })).at(-1)).toEqual({ kind: 'hidden' });
  },
);

test('Planet… is greyed, saying why, when the server offered it and went away', async () => {
  const lost: ServerConnection = { kind: 'lost', features: ['planet'] };

  expect((await watchWith({ isOn: false, reason: 'noAnswer' }, lost)).at(-1)).toEqual({
    kind: 'greyed',
    why: 'off because noAnswer',
  });
});

test('Planet… is ready when the server has Planet', async () => {
  expect((await watchWith({ isOn: true, address: ADDRESS })).at(-1)).toEqual({ kind: 'ready' });
});

test('Planet… in the project menu opens the Planet menu', async () => {
  const kernel = await startPlanet({ isOn: true, address: ADDRESS });
  const api = kernel.apiFor('planet');

  contents.projectMenuItems?.[0]?.act(api);

  expect(findPlanet(api).readShown()).toBe('menu');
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

test('moving the focus out of the Planet menu closes it', async () => {
  fakeServer(LIST);
  const { planet } = await showPlanet({ shown: 'menu' });
  const outside = document.createElement('button');
  document.body.append(outside);

  act(() => {
    outside.focus();
  });

  expect(planet.readShown()).toBe('nothing');
  outside.remove();
});

test('End and Home go to the ends of the Planet menu, and the arrows wrap round', async () => {
  fakeServer(LIST);
  await showPlanet({ shown: 'menu' });
  const items = screen.getAllByRole('menuitem');
  const press = (key: string) => {
    fireEvent.keyDown(document.activeElement ?? document.body, { key });
  };

  press('End');
  expect(document.activeElement).toBe(items.at(-1));
  press('Home');
  expect(document.activeElement).toBe(items[0]);
  press('ArrowUp');
  expect(document.activeElement).toBe(items.at(-1));
});
