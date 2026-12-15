// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { findPlanet } from '../planet-state';
import {
  LIST,
  SAVE_BASE64,
  SAVE_BYTES,
  SHARED,
  fakeServer,
  showPlanet,
  storedMemory,
  storeMemory,
} from './show-planet';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

const WITH_FILE = { ...LIST, '/planet/project': { ...SHARED, file: SAVE_BASE64 } };

async function openViewer(): Promise<HTMLElement> {
  fireEvent.click(await screen.findByRole('button', { name: 'Rain song' }));
  return screen.getByRole('dialog', { name: 'Rain song' });
}

test('Explore lists the newest shared projects as cards with their titles', async () => {
  const calls = fakeServer(LIST);
  await showPlanet();

  expect(await screen.findByRole('heading', { name: 'Rain song' })).toBeTruthy();
  expect(calls[0]?.path).toBe('/planet/projects?text=&tag=&order=newest&page=1');
});

test('pressing a card shows the project up close, with how many moments it has saved', async () => {
  fakeServer(LIST);
  await showPlanet();

  const viewer = await openViewer();

  expect(within(viewer).getByText('Drops')).toBeTruthy();
  expect(within(viewer).getByText('Saved moments: 2')).toBeTruthy();
});

test("Open in the viewer hands the shared save file to the app's own open path", async () => {
  fakeServer(WITH_FILE);
  const { openProject } = await showPlanet();

  fireEvent.click(within(await openViewer()).getByRole('button', { name: 'Open' }));

  expect(await screen.findByText('Opened.')).toBeTruthy();
  expect(openProject).toHaveBeenCalledWith({ bytes: SAVE_BYTES, title: 'Rain song' });
});

test('a tag chip searches for that tag at once', async () => {
  const calls = fakeServer(LIST);
  await showPlanet();

  fireEvent.click(await screen.findByRole('button', { name: 'loop' }));

  await screen.findByRole('heading', { name: 'Rain song' });
  expect(calls.at(-1)?.path).toBe('/planet/projects?text=&tag=loop&order=newest&page=1');
});

test('Most remixed searches at once in that order', async () => {
  const calls = fakeServer(LIST);
  await showPlanet();

  fireEvent.click(await screen.findByRole('button', { name: 'Most remixed' }));

  await screen.findByRole('heading', { name: 'Rain song' });
  expect(calls.at(-1)?.path).toContain('order=remixed');
});

test('no projects found shows a note, not an empty page', async () => {
  fakeServer({ '/planet/projects': { projects: [], hasMore: false } });
  await showPlanet();

  expect(await screen.findByRole('heading', { name: 'No projects found' })).toBeTruthy();
});

test('Start tracking publishes, and keeps the owner key in this browser with the open project', async () => {
  const calls = fakeServer({ ...LIST, '/planet/publish': { id: 'n1', ownerKey: 'secret' } });
  await showPlanet();

  fireEvent.click(await screen.findByRole('button', { name: 'Start tracking…' }));
  await screen.findByText('It is shared with no picture.');
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }));

  expect(await screen.findByText('Published. It is in My projects.')).toBeTruthy();
  expect(calls.at(-1)?.body).toMatchObject({ title: 'My tune', file: SAVE_BASE64 });
  expect(storedMemory()).toEqual({
    mine: [{ id: 'n1', ownerKey: 'secret', title: 'My tune', project: 'p1' }],
    remixOf: null,
  });
});

test('a project opened with Remix is published as a remix of its newest version', async () => {
  const calls = fakeServer({ ...WITH_FILE, '/planet/remix': { id: 'n2', ownerKey: 'secret' } });
  await showPlanet();

  fireEvent.click(within(await openViewer()).getByRole('button', { name: 'Remix' }));
  await screen.findByText('Opened as your remix. Change it, then publish it.');
  fireEvent.click(screen.getByRole('button', { name: 'Start tracking…' }));
  expect(await screen.findByText('This is a remix of “Rain song”.')).toBeTruthy();
  await screen.findByText('It is shared with no picture.');
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }));

  await screen.findByText('Published. It is in My projects.');
  expect(calls.at(-1)?.path).toBe('/planet/remix?id=a1&version=2');
});

test('Report asks first, then reports the project', async () => {
  const calls = fakeServer({ ...LIST, '/planet/report': { ok: true } });
  await showPlanet();

  fireEvent.click(within(await openViewer()).getByRole('button', { name: 'Report…' }));
  fireEvent.click(screen.getByRole('button', { name: 'Report' }));

  expect(await screen.findByText('Reported. Thank you.')).toBeTruthy();
  expect(calls.at(-1)?.path).toBe('/planet/report?id=a1');
});

test('Delete in My projects uses the owner key, then forgets the project', async () => {
  storeMemory({ mine: [{ id: 'n1', title: 'My tune', ownerKey: 'secret' }], remixOf: null });
  const calls = fakeServer({ '/planet/delete': { ok: true } });
  await showPlanet({ shown: 'mine' });

  fireEvent.click(screen.getByRole('button', { name: 'Delete…' }));
  fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

  expect(await screen.findByText('Deleted from Planet.')).toBeTruthy();
  expect(calls).toContainEqual({ path: '/planet/delete?id=n1', body: { ownerKey: 'secret' } });
  expect(storedMemory()).toEqual({ mine: [], remixOf: null });
});

test('My projects with nothing published offers to start tracking', async () => {
  fakeServer({});
  await showPlanet({ shown: 'mine' });

  expect(screen.getByRole('heading', { name: 'Nothing shared yet' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Start tracking this project…' })).toBeTruthy();
});

test('a problem the server names is said in plain words', async () => {
  vi.stubGlobal('fetch', () =>
    Promise.resolve(Response.json({ error: 'too-many' }, { status: 429 })),
  );
  await showPlanet();

  expect(await screen.findByText('Too many at once. Wait a while, then try again.')).toBeTruthy();
});

test('Escape closes the Planet page', async () => {
  fakeServer(LIST);
  const { api } = await showPlanet();

  fireEvent.keyDown(await screen.findByRole('dialog', { name: 'Planet' }), { key: 'Escape' });

  expect(screen.queryByRole('dialog', { name: 'Planet' })).toBeNull();
  expect(findPlanet(api).readShown()).toBe('nothing');
});

test('Show more leaves out a project the first page already showed', async () => {
  const second = { ...SHARED, id: 'a2', title: 'Square spiral' };
  vi.stubGlobal('fetch', (url: string) => {
    const isFirst = url.endsWith('page=1');
    const projects = isFirst ? [SHARED] : [SHARED, second];
    return Promise.resolve(Response.json({ projects, hasMore: isFirst }));
  });
  await showPlanet();

  fireEvent.click(await screen.findByRole('button', { name: 'Show more' }));

  expect(await screen.findByRole('heading', { name: 'Square spiral' })).toBeTruthy();
  expect(screen.getAllByRole('heading', { name: 'Rain song' })).toHaveLength(1);
});

test("an older search that answers late does not replace a newer search's projects", async () => {
  let answerSlowSearch: () => void = () => undefined;
  vi.stubGlobal('fetch', (url: string) => {
    const old = { ...SHARED, id: 'a3', title: 'Old tune' };
    const projects = url.includes('text=fast')
      ? [{ ...SHARED, id: 'a2', title: 'Square spiral' }]
      : [SHARED];
    if (!url.includes('text=slow')) {
      return Promise.resolve(Response.json({ projects, hasMore: false }));
    }
    return new Promise((resolve) => {
      answerSlowSearch = () => {
        resolve(Response.json({ projects: [old], hasMore: false }));
      };
    });
  });
  await showPlanet();
  await screen.findByRole('heading', { name: 'Rain song' });
  const search = (words: string) => {
    fireEvent.change(screen.getByLabelText('Search'), { target: { value: words } });
    fireEvent.click(screen.getByRole('button', { name: 'Find' }));
  };

  search('slow');
  search('fast');
  await screen.findByRole('heading', { name: 'Square spiral' });
  await act(async () => {
    answerSlowSearch();
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

  expect(screen.queryByRole('heading', { name: 'Old tune' })).toBeNull();
  expect(screen.getByRole('heading', { name: 'Square spiral' })).toBeTruthy();
});
