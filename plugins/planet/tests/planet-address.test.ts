// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from 'vitest';
import { goToBlocks, leavePlaylist } from '../planet-address';
import { findPlanet, openExplore } from '../planet-state';
import { startPlanet } from './start-planet';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
  history.replaceState(null, '', '/');
});

async function startAt(hash: string) {
  history.replaceState(null, '', `/${hash}`);
  const kernel = await startPlanet({ isOn: false, reason: 'noAddress' });
  const api = kernel.apiFor('planet');
  return { kernel, api, planet: findPlanet(api) };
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

test("a playlist's link opens the playlist, and its address keeps the id for a reload", async () => {
  const { planet } = await startAt('?Playlist=rainy');

  expect(planet.readShown()).toBe('playlist');
  expect(planet.readPlaylist()).toBe('rainy');
  expect(location.search + location.hash).toBe('?playlist=rainy#planet');
});

test('going Back from a playlist shows the list it was opened from', async () => {
  const { planet } = await startAt('');
  planet.show('playlists');
  const list: unknown = history.state;
  planet.showPlaylist('rainy');
  expect(location.search).toBe('?playlist=rainy');

  history.replaceState(list, '', '/#planet');
  window.dispatchEvent(new PopStateEvent('popstate'));

  expect(planet.readShown()).toBe('playlists');
});

test('Back in a playlist opened by its link goes to Explore', async () => {
  const { planet } = await startAt('?playlist=rainy');

  leavePlaylist(planet);

  expect(planet.readShown()).toBe('explore');
});

test('leaving a playlist for the blocks takes its id out of the address', async () => {
  const { planet } = await startAt('?playlist=rainy');

  goToBlocks(planet);

  expect(planet.readShown()).toBe('nothing');
  expect(location.search + location.hash).toBe('');
});

test('opening the blocks from the Planet page adds an entry, so Back returns to Planet', async () => {
  const { planet } = await startAt('#planet');
  const entries = history.length;

  goToBlocks(planet);

  expect(location.hash).toBe('');
  expect(history.length).toBe(entries + 1);
});

test('closing the page goes back past every screen that was opened in it', async () => {
  const { planet } = await startAt('');
  const go = vi.spyOn(history, 'go').mockImplementation(() => undefined);
  planet.show('playlists');
  planet.showPlaylist('rainy');
  planet.show('explore');

  planet.show('nothing');

  expect(go).toHaveBeenCalledExactlyOnceWith(-3);
});
