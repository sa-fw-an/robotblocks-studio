// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { Answer } from './show-planet';
import { LIST, ROW, SIGNED_IN, fakeServer, showPlanet, storeMemory } from './show-planet';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
  history.replaceState(null, '', '/');
});

const ID = 'aB3dE6gH9jK2mN5p';
const SUMMARY = {
  id: ID,
  name: 'Rainy day',
  description: 'Quiet things',
  maker: 'ana',
  isHiddenHere: 0,
  updatedAt: ROW.updatedAt,
  projectCount: 3,
  cover: 'rain-song',
  coverHasThumbnail: 0,
};
const SONGS = ['Rain song', 'Sun song', 'Wind song'];

function rowsOf(titles: readonly string[]) {
  return titles.map((title) => ({
    ...ROW,
    projectName: title,
    repoName: title.toLowerCase().replace(' ', '-'),
  }));
}

function playlistOf(titles: readonly string[], more: Record<string, string | number> = {}) {
  return { ...SUMMARY, projectCount: titles.length, projects: rowsOf(titles), ...more };
}

function signIn() {
  storeMemory({ account: SIGNED_IN, userId: 'u', mine: [], liked: [], reported: [] });
}

// The page of one playlist, with the server's answers to change as a test goes on.
async function openPlaylist(answers: Record<string, Answer> = {}) {
  const routes: Record<string, Answer> = {
    ...LIST,
    [`/playlists/one/${ID}`]: playlistOf(SONGS),
    ...answers,
  };
  const calls = fakeServer(routes);
  const shown = await showPlanet({ hasPlaylists: true });
  act(() => {
    shown.planet.showPlaylist(ID);
  });
  return { ...shown, routes, calls };
}

function titles(): (string | null)[] {
  return screen
    .getAllByRole('listitem')
    .map((row) => within(row).getAllByText(/song$/)[0]?.textContent ?? null);
}

test('a playlist shows its name, its maker and its projects in order', async () => {
  await openPlaylist();

  expect(await screen.findByRole('heading', { name: 'Rainy day' })).toBeTruthy();
  expect(screen.getByText('Quiet things')).toBeTruthy();
  expect(titles()).toEqual(SONGS);
});

test('someone else can report a playlist, but not change it', async () => {
  const { calls } = await openPlaylist({ '/playlists/report': { success: true } });
  await screen.findByRole('heading', { name: 'Rainy day' });
  expect(screen.queryByRole('button', { name: 'Change the order' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Edit…' })).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'Report…' }));
  fireEvent.click(screen.getByRole('button', { name: 'Report' }));

  expect(await screen.findByRole('button', { name: 'Reported' })).toBeTruthy();
  expect(calls.at(-1)).toMatchObject({ path: '/playlists/report', body: { playlistId: ID } });
});

test('a playlist that is gone says so', async () => {
  await openPlaylist({
    [`/playlists/one/${ID}`]: { status: 404, json: { error: 'no-playlist' } },
  });

  expect(await screen.findByRole('heading', { name: "This playlist isn't here" })).toBeTruthy();
});

test('a server from before playlists says it has none', async () => {
  await openPlaylist({ [`/playlists/one/${ID}`]: { status: 404, json: { error: 'not-found' } } });

  expect(await screen.findByText('This server has no playlists.')).toBeTruthy();
});

test('its maker moves a project down, and its button keeps the focus', async () => {
  signIn();
  const moved = ['Sun song', 'Rain song', 'Wind song'];
  const { calls, announce } = await openPlaylist({ '/playlists/move': playlistOf(moved) });
  fireEvent.click(await screen.findByRole('button', { name: 'Change the order' }));
  const down = screen.getByRole('button', { name: 'Move “Rain song” down' });
  down.focus();

  fireEvent.click(down);

  await vi.waitFor(() => {
    expect(titles()).toEqual(moved);
  });
  const body = { playlistId: ID, repoName: 'rain-song', before: 'wind-song' };
  expect(calls.at(-1)).toMatchObject({ body, token: SIGNED_IN.token });
  expect(document.activeElement).toBe(down);
  expect(announce).toHaveBeenCalledWith('“Rain song” is now 2 of 3.', 'polite');
});

test('moving a project that another tab took out says it is out', async () => {
  signIn();
  const { announce } = await openPlaylist({
    '/playlists/move': playlistOf(['Sun song', 'Wind song']),
  });
  fireEvent.click(await screen.findByRole('button', { name: 'Change the order' }));

  fireEvent.click(screen.getByRole('button', { name: 'Move “Rain song” down' }));

  await vi.waitFor(() => {
    expect(announce).toHaveBeenCalledWith('“Rain song” is out of the playlist.', 'polite');
  });
});

test('two quick presses move a project two places', async () => {
  signIn();
  const { calls } = await openPlaylist({
    '/playlists/move': playlistOf(['Sun song', 'Rain song', 'Wind song']),
  });
  fireEvent.click(await screen.findByRole('button', { name: 'Change the order' }));
  const down = screen.getByRole('button', { name: 'Move “Rain song” down' });

  fireEvent.click(down);
  fireEvent.click(down);

  await vi.waitFor(() => {
    expect(calls.filter(({ path }) => path === '/playlists/move')).toHaveLength(2);
  });
  // The second is worked out from the list the first one left, where only the end is after it.
  expect(calls.at(-1)?.body).toEqual({ playlistId: ID, repoName: 'rain-song' });
});

test('a project taken out leaves the list, and the focus goes to the row in its place', async () => {
  signIn();
  await openPlaylist({ '/playlists/remove': playlistOf(['Sun song', 'Wind song']) });
  fireEvent.click(await screen.findByRole('button', { name: 'Change the order' }));
  const remove = screen.getByRole('button', { name: 'Take “Rain song” out of the playlist' });
  remove.focus();

  fireEvent.click(remove);

  await vi.waitFor(() => {
    expect(titles()).toEqual(['Sun song', 'Wind song']);
  });
  const down = screen.getByRole('button', { name: 'Move “Sun song” down' });
  expect(document.activeElement).toBe(down);
});

test('projects not shared now are counted for the maker, who can take them out', async () => {
  signIn();
  const { calls } = await openPlaylist({
    [`/playlists/one/${ID}`]: playlistOf(SONGS, { notShownCount: 2 }),
    '/playlists/removeNotShown': playlistOf(SONGS),
  });

  fireEvent.click(await screen.findByRole('button', { name: 'Take them out' }));

  await vi.waitFor(() => {
    expect(screen.queryByRole('button', { name: 'Take them out' })).toBeNull();
  });
  expect(calls.at(-1)?.path).toBe('/playlists/removeNotShown');
});

test('a project opened from a playlist goes on to the next one, up to the last', async () => {
  await openPlaylist();
  fireEvent.click(await screen.findByRole('button', { name: /Sun song/ }));
  expect(screen.getByText('2 of 3')).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Next' }));

  const viewer = screen.getByRole('dialog', { name: 'Wind song' });
  expect(within(viewer).getByRole<HTMLButtonElement>('button', { name: 'Next' }).disabled).toBe(
    true,
  );
  fireEvent.keyDown(viewer, { key: 'Escape' });
  expect(screen.queryByRole('dialog', { name: 'Wind song' })).toBeNull();
  expect(screen.getByRole('heading', { name: 'Rainy day' })).toBeTruthy();
});

test('Copy link gives the link that opens the playlist', async () => {
  const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
  await openPlaylist();

  fireEvent.click(await screen.findByRole('button', { name: 'Copy link' }));

  await vi.waitFor(() => {
    expect(write).toHaveBeenCalledWith(new URL(`./?playlist=${ID}`, location.href).href);
  });
});

test('Edit changes the name of a playlist, and closes once it is saved', async () => {
  signIn();
  const renamed = playlistOf(SONGS, { name: 'Stormy day' });
  const { routes } = await openPlaylist({ '/playlists/change': renamed });
  fireEvent.click(await screen.findByRole('button', { name: 'Edit…' }));
  routes[`/playlists/one/${ID}`] = renamed;
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Stormy day' } });

  fireEvent.click(screen.getByRole('button', { name: 'Save' }));

  expect(await screen.findByRole('heading', { name: 'Stormy day' })).toBeTruthy();
  expect(screen.queryByLabelText('Name')).toBeNull();
});

test('deleting a playlist asks first, then leaves it', async () => {
  signIn();
  const { planet, calls } = await openPlaylist({ '/playlists/delete': { success: true } });
  fireEvent.click(await screen.findByRole('button', { name: 'Delete…' }));
  expect(calls.map(({ path }) => path)).not.toContain('/playlists/delete');

  fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

  await vi.waitFor(() => {
    expect(planet.readShown()).not.toBe('playlist');
  });
});
