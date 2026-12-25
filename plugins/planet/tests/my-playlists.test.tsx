// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { LIST, ROW, SIGNED_IN, fakeServer, showPlanet, storeMemory } from './show-planet';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
  history.replaceState(null, '', '/');
});

const RAINY = {
  id: 'rainy',
  name: 'Rainy day',
  description: '',
  maker: 'ana',
  isHiddenHere: 0,
  projectCount: 1,
  cover: null,
  coverHasThumbnail: null,
  hasProject: 0,
};
const LOUD = { ...RAINY, id: 'loud', name: 'Loud ones', hasProject: 1 };

function signIn() {
  storeMemory({ account: SIGNED_IN, userId: 'u', mine: [], liked: [], reported: [] });
}

async function openAddDialog(): Promise<HTMLElement> {
  fireEvent.click(await screen.findByRole('button', { name: /Rain song/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Add to playlist…' }));
  return screen.getByRole('dialog', { name: 'Add to playlist' });
}

test('nothing about playlists shows when the server has none', async () => {
  signIn();
  fakeServer(LIST);
  await showPlanet();
  expect(screen.queryByRole('button', { name: 'My playlists' })).toBeNull();

  fireEvent.click(await screen.findByRole('button', { name: /Rain song/ }));

  expect(screen.queryByRole('button', { name: 'Add to playlist…' })).toBeNull();
});

test('My playlists asks someone signed out to sign in, and calls nothing', async () => {
  const calls = fakeServer(LIST);
  const { planet } = await showPlanet({ shown: 'playlists', hasPlaylists: true });

  fireEvent.click(screen.getAllByRole('button', { name: 'Sign in' }).at(-1) ?? document.body);

  expect(planet.readSignIn()).not.toBeNull();
  expect(calls.filter(({ path }) => path.startsWith('/playlists'))).toEqual([]);
});

test('a new playlist opens once it is made', async () => {
  signIn();
  const calls = fakeServer({
    '/playlists/mine': { data: [] },
    '/playlists/make': { ...RAINY, projects: [] },
    '/playlists/one/rainy': { ...RAINY, projects: [] },
  });
  const { planet } = await showPlanet({ shown: 'playlists', hasPlaylists: true });
  fireEvent.click(await screen.findByRole('button', { name: 'New playlist…' }));
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: ' Rainy day ' } });

  fireEvent.click(screen.getByRole('button', { name: 'Make playlist' }));

  await vi.waitFor(() => {
    expect(planet.readPlaylist()).toBe('rainy');
  });
  const made = calls.find(({ path }) => path === '/playlists/make');
  expect(made?.body).toEqual({ name: 'Rainy day', description: '' });
});

test('a name that is taken stays in its box, with the reason', async () => {
  signIn();
  fakeServer({
    '/playlists/mine': { data: [RAINY] },
    '/playlists/make': { status: 409, json: { error: 'playlist-name-taken' } },
  });
  await showPlanet({ shown: 'playlists', hasPlaylists: true });
  fireEvent.click(await screen.findByRole('button', { name: 'New playlist…' }));
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Rainy day' } });

  fireEvent.click(screen.getByRole('button', { name: 'Make playlist' }));

  expect(await screen.findByText(/You already have a playlist with that name/)).toBeTruthy();
  expect(screen.getByLabelText<HTMLInputElement>('Name').value).toBe('Rainy day');
});

test('a session that ended while a name was typed asks to sign in, and brings the name back', async () => {
  signIn();
  fakeServer({
    '/playlists/mine': { data: [RAINY] },
    '/playlists/make': { status: 401, json: { error: 'sign-in' } },
  });
  const { planet } = await showPlanet({ shown: 'playlists', hasPlaylists: true });
  fireEvent.click(await screen.findByRole('button', { name: 'New playlist…' }));
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Storms' } });
  fireEvent.click(screen.getByRole('button', { name: 'Make playlist' }));
  await vi.waitFor(() => {
    expect(planet.readSignIn()).not.toBeNull();
  });

  void planet.readSignIn()?.then?.();

  expect((await screen.findByLabelText<HTMLInputElement>('Name')).value).toBe('Storms');
});

test('Add to playlist shows which playlists have the project, and a check puts it in one', async () => {
  signIn();
  const calls = fakeServer({
    ...LIST,
    '/playlists/mine': { data: [RAINY, LOUD] },
    '/playlists/add': { ...RAINY, projects: [ROW] },
  });
  await showPlanet({ hasPlaylists: true });
  const dialog = await openAddDialog();
  const rainy = await within(dialog).findByRole<HTMLInputElement>('checkbox', {
    name: 'Rainy day',
  });
  const loud = within(dialog).getByRole<HTMLInputElement>('checkbox', { name: 'Loud ones' });
  expect([rainy.checked, loud.checked]).toEqual([false, true]);

  fireEvent.click(rainy);

  expect(rainy.checked).toBe(true);
  await vi.waitFor(() => {
    const added = calls.find(({ path }) => path === '/playlists/add');
    expect(added?.body).toEqual({ playlistId: 'rainy', repoName: 'rain-song' });
  });
});

test('a check the server refuses goes back, and says why', async () => {
  signIn();
  fakeServer({
    ...LIST,
    '/playlists/mine': { data: [RAINY] },
    '/playlists/add': { status: 409, json: { error: 'playlist-full' } },
  });
  await showPlanet({ hasPlaylists: true });
  const dialog = await openAddDialog();
  const rainy = await within(dialog).findByRole<HTMLInputElement>('checkbox', {
    name: 'Rainy day',
  });

  fireEvent.click(rainy);

  expect(await within(dialog).findByText(/This playlist is full/)).toBeTruthy();
  expect(rainy.checked).toBe(false);
});

test("a maker's playlists show above their projects, a few at first", async () => {
  const many = Array.from({ length: 6 }, (_each, index) => ({
    ...RAINY,
    id: `list-${index}`,
    name: `List ${index}`,
  }));
  fakeServer({
    '/allRepos': {
      ...LIST['/allRepos'],
      data: [{ ...ROW, maker: 'ana' }],
    },
    '/tagManifest': LIST['/tagManifest'],
    '/playlists/by/ana': { data: many },
  });
  await showPlanet({ hasPlaylists: true });
  fireEvent.click(await screen.findByRole('button', { name: 'Projects by ana' }));
  await screen.findByRole('heading', { name: 'Playlists by ana' });
  expect(screen.getAllByRole('button', { name: /^List/ })).toHaveLength(4);

  fireEvent.click(screen.getByRole('button', { name: 'Show all 6' }));

  expect(screen.getAllByRole('button', { name: /^List/ })).toHaveLength(6);
});
