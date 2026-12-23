// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import {
  SAVE_BASE64,
  SAVE_BYTES,
  TRACKED,
  fakeServer,
  showPlanet,
  storeMemory,
} from './show-planet';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});

const COMMITS = [
  { sha: 's3', commit: { message: 'Faster drums', author: { date: '2026-12-03T10:00:00Z' } } },
  { sha: 's2', commit: { message: 'Added a loop', author: { date: '2026-12-02T10:00:00Z' } } },
  {
    sha: 's1',
    commit: { message: 'Add projectData.json', author: { date: '2026-12-01T10:00:00Z' } },
  },
  { sha: 's0', commit: { message: 'Add metaData.json', author: { date: '2026-12-01T10:00:00Z' } } },
];
const HISTORY = {
  '/commitHistory': COMMITS,
  '/getProjectDataAtCommit': SAVE_BASE64,
  '/openPR': [],
};

function travelPanel(): HTMLElement {
  return screen.getByRole('complementary', { name: 'Time travel' });
}

test('for a project not tracked yet, the Planet menu offers Track my project', async () => {
  fakeServer({});
  await showPlanet({ shown: 'menu' });

  expect(screen.getByRole('menuitem', { name: 'Track my project…' })).toBeTruthy();
  expect(screen.queryByRole('menuitem', { name: 'Save this moment…' })).toBeNull();
});

test('for a tracked project, the menu says so and offers Save this moment and Time travel', async () => {
  storeMemory({ mine: [TRACKED] });
  fakeServer({});
  await showPlanet({ shown: 'menu' });

  expect(screen.getByText('My project: My tune')).toBeTruthy();
  expect(screen.getByRole('menuitem', { name: 'Save this moment…' })).toBeTruthy();
  expect(screen.getByRole('menuitem', { name: 'Time travel' })).toBeTruthy();
});

test('the Planet menu has one item for Explore, not a second one that leads to the same place', async () => {
  fakeServer({});
  await showPlanet({ shown: 'menu' });

  const items = screen.getAllByRole('menuitem').map((item) => item.textContent);

  expect(items).toEqual(['Track my project…', 'Explore Planet', 'My projects', 'How it works']);
});

test('Track my project makes a repo of the open project and keeps its owner key here', async () => {
  const calls = fakeServer({ '/create': { success: true, key: 'k1', repository: 'Song' } });
  const { planet } = await showPlanet({ shown: 'menu' });

  fireEvent.click(screen.getByRole('menuitem', { name: 'Track my project…' }));
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Song' } });
  await screen.findByText('It goes with no picture.');
  fireEvent.click(screen.getByRole('button', { name: 'Start tracking' }));

  await vi.waitFor(() => {
    expect(planet.readMemory().mine[0]).toMatchObject({
      repoName: 'Song',
      ownerKey: 'k1',
      project: 'p1',
    });
  });
  expect(calls[0]?.body).toMatchObject({
    repoName: 'Song',
    projectName: 'Song',
    projectData: SAVE_BASE64,
  });
});

test('offline, Track my project waits, and the project is made once the browser is back online', async () => {
  const onLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  const calls = fakeServer({ '/create': { success: true, key: 'k1', repository: 'Song' } });
  const { planet, notify } = await showPlanet({ shown: 'menu' });
  fireEvent.click(screen.getByRole('menuitem', { name: 'Track my project…' }));
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Song' } });
  await screen.findByText('It goes with no picture.');
  fireEvent.click(screen.getByRole('button', { name: 'Start tracking' }));
  await vi.waitFor(() => {
    expect(planet.readMemory().mine[0]?.ownerKey).toBeNull();
  });
  expect(calls).toEqual([]);

  onLine.mockReturnValue(true);
  window.dispatchEvent(new Event('online'));

  await vi.waitFor(() => {
    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({
        words: 'Your saves from offline are on Planet now.',
        kind: 'success',
      }),
    );
  });
  expect(planet.readMemory().mine[0]).toMatchObject({ repoName: 'Song', ownerKey: 'k1' });
});

test('Time travel lists the saved moments newest first, with the first files as one start', async () => {
  storeMemory({ mine: [TRACKED] });
  fakeServer(HISTORY);
  await showPlanet({ shown: 'mine' });

  const rows = await within(travelPanel()).findAllByRole('listitem');

  expect(rows.map((row) => row.querySelector('strong')?.textContent)).toEqual([
    'Faster drums',
    'Added a loop',
    'Where it started',
  ]);
  expect(within(rows[0] ?? document.body).getByText('You are here')).toBeTruthy();
});

test('Time travel leaves out the version that only saved a new picture when the project was shared', async () => {
  storeMemory({ mine: [TRACKED] });
  const picture = {
    sha: 's4',
    commit: { message: 'Update thumbnail.png', author: { date: '2026-12-04T10:00:00Z' } },
  };
  fakeServer({ ...HISTORY, '/commitHistory': [picture, ...COMMITS] });
  await showPlanet({ shown: 'mine' });

  const rows = await within(travelPanel()).findAllByRole('listitem');

  expect(rows.map((row) => row.querySelector('strong')?.textContent)).toEqual([
    'Faster drums',
    'Added a loop',
    'Where it started',
  ]);
  expect(within(rows[0] ?? document.body).getByText('You are here')).toBeTruthy();
});

test('Save this moment sends the open project as a new version with its message', async () => {
  storeMemory({ mine: [TRACKED] });
  const calls = fakeServer({ ...HISTORY, '/edit': { message: 'ok' } });
  await showPlanet({ shown: 'menu' });

  fireEvent.click(screen.getByRole('menuitem', { name: 'Save this moment…' }));
  fireEvent.change(screen.getByLabelText('What did you change?'), { target: { value: 'Faster' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save moment' }));

  await vi.waitFor(() => {
    expect(calls.find((call) => call.path === '/edit')).toEqual({
      path: '/edit',
      method: 'PUT',
      body: {
        repoName: 'my-tune',
        key: 'secret',
        projectData: SAVE_BASE64,
        commitMessage: 'Faster',
      },
    });
  });
});

test('offline, a saved moment waits in Time travel until the browser is back online', async () => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  storeMemory({ mine: [{ ...TRACKED, recent: [{ sha: 's1', message: 'Start', created: '' }] }] });
  fakeServer({});
  await showPlanet({ shown: 'mine' });

  fireEvent.click(within(travelPanel()).getByRole('button', { name: 'Save this moment…' }));
  fireEvent.change(screen.getByLabelText('What did you change?'), {
    target: { value: 'On the bus' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save moment' }));

  expect(await within(travelPanel()).findByText('Waits to sync')).toBeTruthy();
  expect(within(travelPanel()).getByText('On the bus')).toBeTruthy();
});

test('going back with unsaved changes asks first, and Go back without saving restores that moment', async () => {
  storeMemory({ mine: [TRACKED] });
  fakeServer(HISTORY);
  const restore = vi.fn(() => Promise.resolve(undefined));
  const { planet } = await showPlanet({ shown: 'mine', restore: { restore } });

  const back = await within(travelPanel()).findByRole('button', {
    name: 'Go back to “Added a loop”',
  });
  fireEvent.click(back);
  fireEvent.click(screen.getByRole('button', { name: 'Go back without saving' }));

  await vi.waitFor(() => {
    expect(restore).toHaveBeenCalledWith(SAVE_BYTES);
  });
  await vi.waitFor(() => {
    expect(planet.readMemory().mine[0]?.here).toBe('s2');
  });
});

test('Undo my changes puts back the moment the project is at', async () => {
  storeMemory({ mine: [TRACKED] });
  const calls = fakeServer(HISTORY);
  const restore = vi.fn(() => Promise.resolve(undefined));
  await showPlanet({ shown: 'mine', restore: { restore } });

  fireEvent.click(await within(travelPanel()).findByRole('button', { name: 'Undo my changes' }));
  fireEvent.click(
    within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Undo my changes' }),
  );

  await vi.waitFor(() => {
    expect(restore).toHaveBeenCalled();
  });
  expect(calls.some((call) => call.path.includes('sha=s3'))).toBe(true);
});

test('Share on Planet sends the words, tags and picture others see', async () => {
  storeMemory({ mine: [TRACKED] });
  const calls = fakeServer({
    ...HISTORY,
    '/publish': { message: 'ok' },
    '/tagManifest': { success: true, data: {} },
  });
  const { planet } = await showPlanet({ shown: 'mine' });

  fireEvent.click(within(travelPanel()).getByRole('button', { name: 'Share on Planet…' }));
  fireEvent.change(screen.getByLabelText('Another tag'), { target: { value: 'drums' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
  await screen.findByText('It goes with no picture.');
  fireEvent.click(screen.getByRole('button', { name: 'Share' }));

  await vi.waitFor(() => {
    expect(planet.readMemory().mine[0]?.isShown).toBe(true);
  });
  expect(calls.find((call) => call.path === '/publish')?.body).toEqual({
    repoName: 'my-tune',
    key: 'secret',
    projectName: 'My tune',
    description: '',
    tags: ['drums'],
  });
});

test('a remix offers its changes to the project it came from', async () => {
  storeMemory({
    mine: [{ ...TRACKED, remixedFrom: { repoName: 'rain-song', title: 'Rain song' } }],
  });
  const calls = fakeServer({ ...HISTORY, '/create-pr': { success: true, prUrl: 'x' } });
  await showPlanet({ shown: 'mine' });

  expect(within(travelPanel()).getByText('Remixed from “Rain song”')).toBeTruthy();
  fireEvent.click(within(travelPanel()).getByRole('button', { name: 'Offer my changes…' }));
  fireEvent.click(screen.getByRole('button', { name: 'Offer changes' }));

  await vi.waitFor(() => {
    expect(calls.find((call) => call.path === '/create-pr')?.body).toEqual({
      forkRepo: 'my-tune',
      key: 'secret',
      updatedProjectData: SAVE_BASE64,
    });
  });
});

test('changes others offered show under Time travel, each to open', async () => {
  storeMemory({ mine: [TRACKED] });
  const offer = {
    pr: { number: 4, title: 'Louder', user: { login: 'ana' }, created_at: '' },
    projectData: SAVE_BASE64,
  };
  fakeServer({ ...HISTORY, '/openPR': [offer] });
  const { openProject } = await showPlanet({ shown: 'mine' });

  const offers = await screen.findByRole('region', { name: 'Changes offered to you' });
  await within(offers).findByText('Louder');
  fireEvent.click(within(offers).getByRole('button', { name: 'Open' }));

  await vi.waitFor(() => {
    expect(openProject).toHaveBeenCalledWith({ bytes: SAVE_BYTES, title: 'Louder' });
  });
});
