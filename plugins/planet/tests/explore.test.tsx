// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import {
  LIST,
  ROW,
  SAVE_BASE64,
  SAVE_BYTES,
  fakeServer,
  showPlanet,
  storeMemory,
  storedMemory,
  SIGNED_IN,
  TRACKED,
} from './show-planet';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});

async function openViewer(): Promise<HTMLElement> {
  fireEvent.click(await screen.findByRole('button', { name: /Rain song/ }));
  return screen.getByRole('dialog', { name: 'Rain song' });
}

test('Explore shows each shared project as a card with its maker and likes', async () => {
  fakeServer(LIST);
  await showPlanet();

  await screen.findByRole('button', { name: /Rain song/ });
  const card = screen.getByRole('listitem');

  expect(card.textContent).toContain('by Ana');
  expect(card.textContent).toContain('Likes: 3');
});

test('a sort chip asks for the projects again in that order', async () => {
  const calls = fakeServer(LIST);
  await showPlanet();
  await screen.findByRole('button', { name: /Rain song/ });

  fireEvent.click(screen.getByRole('button', { name: 'Most liked' }));

  await vi.waitFor(() => {
    expect(calls.at(-1)?.path).toContain('sort=likes');
  });
});

test('the tags Planet shows first become chips that find projects with that tag', async () => {
  const tags = {
    loop: { TagName: 'Loop', IsTagUserAddable: '1', IsDisplayTag: '1', usageCount: 2 },
  };
  const calls = fakeServer({ ...LIST, '/tagManifest': { success: true, data: tags } });
  await showPlanet();

  fireEvent.click(await screen.findByRole('button', { name: 'Loop' }));

  await vi.waitFor(() => {
    expect(calls.at(-1)?.path).toContain('topic=loop');
  });
});

test('the search box finds projects by their words', async () => {
  const calls = fakeServer(LIST);
  await showPlanet();

  const box = screen.getByRole('searchbox', { name: 'Search projects and people' });
  fireEvent.change(box, { target: { value: 'rain' } });
  fireEvent.submit(box);

  await vi.waitFor(() => {
    expect(calls.at(-1)?.path).toContain('/search?');
  });
  expect(screen.getByText('Projects that match “rain”')).toBeTruthy();
});

test('the viewer shows the project up close, with Remix as its main action', async () => {
  fakeServer(LIST);
  await showPlanet();

  const viewer = await openViewer();

  expect(within(viewer).getByText('Drops')).toBeTruthy();
  expect(within(viewer).getByRole('button', { name: 'Remix' }).className).toContain('is-primary');
});

test('Download saves a project as a zip file, and keeps its address until the browser has started', async () => {
  fakeServer({ ...LIST, '/download/rain-song': {} });
  await showPlanet();
  const viewer = await openViewer();
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:zip');
  const revoke = vi.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined);
  const names: string[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    names.push(this.download);
  });

  fireEvent.click(within(viewer).getByRole('button', { name: 'Download' }));
  await within(viewer).findByText('Downloaded.');

  expect(names).toEqual(['rain-song.zip']);
  expect(revoke).not.toHaveBeenCalled();
});

test('leaving My Projects goes back to every page of Explore, not only the last one', async () => {
  const page = (number: number) => ({
    data: [{ ...ROW, repoName: `song-${String(number)}`, projectName: `Song ${String(number)}` }],
    meta: { page: number, totalPages: 2 },
  });
  fakeServer({ ...LIST, '/allRepos': page(1), '/commitHistory': [] });
  const fetchFirst = globalThis.fetch;
  vi.stubGlobal('fetch', (url: string, options?: RequestInit) =>
    url.includes('/allRepos?page=2')
      ? Promise.resolve(Response.json(page(2)))
      : fetchFirst(url, options),
  );
  await showPlanet();
  fireEvent.click(await screen.findByRole('button', { name: 'Show more' }));
  const second = await screen.findByRole('button', { name: /Song 2/ });
  await vi.waitFor(() => {
    expect(document.activeElement).toBe(second);
  });

  fireEvent.click(screen.getByRole('button', { name: 'My Projects' }));
  fireEvent.click(screen.getByRole('button', { name: 'Explore' }));

  expect(await screen.findByRole('button', { name: /Song 1/ })).toBeTruthy();
});

test("the browser's Back takes the viewer away with the page under it", async () => {
  fakeServer(LIST);
  const { planet } = await showPlanet();
  await openViewer();

  act(() => {
    planet.show('nothing');
  });

  expect(screen.queryByRole('dialog', { name: 'Rain song' })).toBeNull();
});

test('the viewer has one way back to the list, All projects, and it closes the viewer', async () => {
  fakeServer(LIST);
  await showPlanet();
  const viewer = await openViewer();

  expect(within(viewer).queryByRole('button', { name: 'Close the project' })).toBeNull();
  fireEvent.click(within(viewer).getByRole('button', { name: 'All projects' }));

  expect(screen.queryByRole('dialog', { name: 'Rain song' })).toBeNull();
});

const REMIXED = {
  ...LIST,
  '/fork': {
    repoName: 'fork-rain',
    projectData: btoa(encodeURIComponent(JSON.stringify(SAVE_BASE64))),
  },
};

test('Remix makes a copy that is mine, opens it, and tracks it with credit to the original', async () => {
  storeMemory({ account: SIGNED_IN, mine: [] });
  const calls = fakeServer(REMIXED);
  const { openProject } = await showPlanet();

  fireEvent.click(within(await openViewer()).getByRole('button', { name: 'Remix' }));

  await vi.waitFor(() => {
    expect(openProject).toHaveBeenCalledWith({ bytes: SAVE_BYTES, title: 'Remix of Rain song' });
  });
  expect(calls.find((call) => call.path === '/fork')?.body).toEqual({
    repositoryName: 'rain-song',
  });
  expect(storedMemory()).toMatchObject({
    mine: [
      {
        repoName: 'fork-rain',
        title: 'Remix of Rain song',
        account: 'ana',
        project: 'p1',
        remixedFrom: { repoName: 'rain-song', title: 'Rain song' },
      },
    ],
  });
});

test('a Remix merged into the open project is mine, but does not track that project', async () => {
  storeMemory({ account: SIGNED_IN, mine: [] });
  fakeServer(REMIXED);
  const { openProject } = await showPlanet({ isMerged: true });

  fireEvent.click(within(await openViewer()).getByRole('button', { name: 'Remix' }));

  await vi.waitFor(() => {
    expect(openProject).toHaveBeenCalled();
    expect(storedMemory()).toMatchObject({ mine: [{ repoName: 'fork-rain', project: null }] });
  });
});

const OPENABLE = { ...LIST, '/getProjectData': { content: SAVE_BASE64 } };

test("opening someone else's project in place of mine stops tracking it, so no moment goes to my repo", async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  fakeServer(OPENABLE);
  const { notify } = await showPlanet();

  fireEvent.click(within(await openViewer()).getByRole('button', { name: 'Open' }));

  await vi.waitFor(() => {
    expect(notify).toHaveBeenCalled();
  });
  expect(storedMemory()).toMatchObject({ mine: [{ repoName: 'my-tune', project: null }] });
});

test("merging someone else's project into mine keeps tracking mine", async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  fakeServer(OPENABLE);
  const { notify } = await showPlanet({ isMerged: true });

  fireEvent.click(within(await openViewer()).getByRole('button', { name: 'Open' }));

  await vi.waitFor(() => {
    expect(notify).toHaveBeenCalled();
  });
  expect(storedMemory()).toMatchObject({ mine: [{ repoName: 'my-tune', project: 'p1' }] });
});

test('opening my own project tracks it again, in place of the one that was open', async () => {
  const rain = { ...TRACKED, repoName: 'rain-song', title: 'Rain song', project: null };
  storeMemory({ account: SIGNED_IN, mine: [TRACKED, rain] });
  fakeServer(OPENABLE);
  const { notify } = await showPlanet();

  fireEvent.click(within(await openViewer()).getByRole('button', { name: 'Open' }));

  await vi.waitFor(() => {
    expect(notify).toHaveBeenCalled();
  });
  expect(storedMemory()).toMatchObject({
    mine: [
      { repoName: 'rain-song', project: 'p1' },
      { repoName: 'my-tune', project: null },
    ],
  });
});

test('Like counts once for this browser, and pressing it again takes the like back', async () => {
  const calls = fakeServer({ ...LIST, '/like': { repoName: 'rain-song', liked: true, likes: 4 } });
  await showPlanet();
  const viewer = await openViewer();

  fireEvent.click(within(viewer).getByRole('button', { name: /Like/ }));

  const liked = await within(viewer).findByRole('button', { name: /Liked/ });
  expect(liked.getAttribute('aria-pressed')).toBe('true');
  expect(liked.textContent).toContain('4');
  expect(calls.at(-1)?.body).toMatchObject({ repoName: 'rain-song', like: true });

  const later = fakeServer({ '/like': { repoName: 'rain-song', liked: false, likes: 3 } });
  fireEvent.click(liked);

  const like = await within(viewer).findByRole('button', { name: /^Like/ });
  await vi.waitFor(() => {
    expect(like.textContent).toBe('Like3');
  });
  expect(like.getAttribute('aria-pressed')).toBe('false');
  expect(later.at(-1)?.body).toMatchObject({ repoName: 'rain-song', like: false });
});

test('Report asks why, then tells the server', async () => {
  const calls = fakeServer({ ...LIST, '/report': { message: 'ok' } });
  await showPlanet();

  fireEvent.click(within(await openViewer()).getByRole('button', { name: 'Report…' }));
  fireEvent.change(screen.getByLabelText('Why? (you can leave this empty)'), {
    target: { value: 'Unkind words' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Report' }));

  await vi.waitFor(() => {
    expect(calls.at(-1)).toMatchObject({
      path: '/report',
      body: { repoName: 'rain-song', description: 'Unkind words' },
    });
  });
});

test('opening a project closes Planet, so its blocks show', async () => {
  fakeServer({ ...LIST, '/getProjectData': { content: SAVE_BASE64 } });
  const { planet, notify } = await showPlanet();

  fireEvent.click(within(await openViewer()).getByRole('button', { name: 'Open' }));

  await vi.waitFor(() => {
    expect(planet.readShown()).toBe('nothing');
  });
  expect(notify).toHaveBeenCalledWith(expect.objectContaining({ words: 'Opened.' }));
});

test('a Remix that was not opened says the copy is in My Projects', async () => {
  storeMemory({ account: SIGNED_IN, mine: [] });
  fakeServer(REMIXED);
  await showPlanet({ files: { openProject: () => Promise.resolve(false) } });

  fireEvent.click(within(await openViewer()).getByRole('button', { name: 'Remix' }));

  const words = await screen.findAllByText('Your remix is in My Projects. Nothing was opened.');
  expect(words.length).toBeGreaterThan(0);
});

test("the browser's Back closes a project up close, and leaves the list open", async () => {
  fakeServer(LIST);
  const { planet } = await showPlanet();
  const list: unknown = history.state;
  await openViewer();
  expect(history.state).not.toEqual(list);

  act(() => {
    history.replaceState(list, '');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });

  expect(screen.queryByRole('dialog', { name: 'Rain song' })).toBeNull();
  expect(planet.readShown()).toBe('explore');
});

test('signed out, a project hidden meanwhile says so, and does not ask to sign in', async () => {
  fakeServer({ ...LIST, '/getProjectData': { status: 404, json: { error: 'not-shared' } } });
  await showPlanet();

  fireEvent.click(within(await openViewer()).getByRole('button', { name: 'Open' }));

  expect((await screen.findAllByText(/isn't shared on Planet/)).length).toBeGreaterThan(0);
  expect(screen.queryByRole('dialog', { name: 'Sign in to Planet' })).toBeNull();
});
