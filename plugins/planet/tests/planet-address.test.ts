// @vitest-environment happy-dom
import { makeBaseStandIns } from '@rbs/kernel';
import { afterEach, expect, test, vi } from 'vitest';
import { findPlanet, openExplore, openServerSettings } from '../planet-state';
import { startPlanet } from './start-planet';

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
  history.replaceState(null, '', '/');
});

async function startAt(hash: string) {
  history.replaceState(null, '', `/${hash}`);
  const openSettings = vi.fn();
  const tools = { ...makeBaseStandIns().tools, openSettings };
  const kernel = await startPlanet({ isOn: false, reason: 'noAddress' }, { tools });
  const api = kernel.apiFor('planet');
  return { kernel, api, planet: findPlanet(api), openSettings };
}

test('the Planet page opens at #planet, and going Back closes it', async () => {
  const { planet } = await startAt('#project/one');

  planet.show('explore');
  expect(location.hash).toBe('#planet');

  history.replaceState(null, '', '/#project/one');
  window.dispatchEvent(new PopStateEvent('popstate'));
  expect(planet.readShown()).toBe('nothing');
});

test("opened from Home, Planet takes the project's entry, so Back goes to Home", async () => {
  const { api } = await startAt('#project/one');
  const entries = history.length;

  openExplore(api);

  expect(location.hash).toBe('#planet');
  expect(history.length).toBe(entries);
});

test('a reload at #planet opens the Planet page again', async () => {
  const { planet } = await startAt('#planet');

  expect(planet.readShown()).toBe('explore');
});

test('a stopped Planet no longer follows the address', async () => {
  const { kernel, planet } = await startAt('');
  kernel.stopPlugins();

  history.replaceState(null, '', '/#planet');
  window.dispatchEvent(new PopStateEvent('popstate'));

  expect(planet.readShown()).toBe('nothing');
});

test('Open Settings leaves Planet for the blocks, with Planet still one Back away', async () => {
  const { api, planet, openSettings } = await startAt('#home');
  openExplore(api);
  const entries = history.length;

  openServerSettings(api);

  expect(planet.readShown()).toBe('nothing');
  expect(location.hash).toBe('');
  expect(history.length).toBe(entries + 1);
  expect(openSettings).toHaveBeenCalledOnce();
});
