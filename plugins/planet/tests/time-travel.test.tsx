// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import {
  ROW,
  SAVE_BASE64,
  SAVE_BYTES,
  SIGNED_IN,
  TRACKED,
  fakeServer,
  projectWithId,
  saveMomentInTimeTravel,
  showPlanet,
  storeMemory,
  travelPanel,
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

test('for a project not tracked yet, the Planet menu offers Track my project', async () => {
  fakeServer({});
  await showPlanet({ shown: 'menu' });

  expect(screen.getByRole('menuitem', { name: 'Track my project…' })).toBeTruthy();
  expect(screen.queryByRole('menuitem', { name: 'Save this moment…' })).toBeNull();
});

test('for a tracked project, the menu says so and offers Save this moment and Time travel', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  fakeServer({});
  await showPlanet({ shown: 'menu' });

  expect(screen.getByText('My project: My tune')).toBeTruthy();
  expect(screen.getByRole('menuitem', { name: 'Save this moment…' })).toBeTruthy();
  expect(screen.getByRole('menuitem', { name: 'Time travel' })).toBeTruthy();
});

test('a title with dollar signs shows as it was typed', async () => {
  storeMemory({ account: SIGNED_IN, mine: [{ ...TRACKED, title: 'Ca$$h' }] });
  fakeServer({});
  await showPlanet({ shown: 'menu' });

  expect(screen.getByText('My project: Ca$$h')).toBeTruthy();
});

test('the Planet menu has one item for Explore, not a second one that leads to the same place', async () => {
  fakeServer({});
  await showPlanet({ shown: 'menu' });

  const items = screen.getAllByRole('menuitem').map((item) => item.textContent);

  expect(items).toEqual(['Track my project…', 'Explore Planet', 'My projects', 'How it works']);
});

test('Track my project makes a repo of the open project for the signed-in account', async () => {
  storeMemory({ account: SIGNED_IN, mine: [] });
  const calls = fakeServer({ '/create': { success: true, repository: 'Song' } });
  const { planet } = await showPlanet({ shown: 'menu' });

  fireEvent.click(screen.getByRole('menuitem', { name: 'Track my project…' }));
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Song' } });
  await screen.findByText('Its blocks show in place of a picture.');
  fireEvent.click(screen.getByRole('button', { name: 'Start tracking' }));

  await vi.waitFor(() => {
    expect(planet.readMemory().mine[0]).toMatchObject({
      repoName: 'Song',
      account: 'ana',
      project: 'p1',
    });
  });
  expect(calls[0]?.body).toMatchObject({
    repoName: 'Song',
    projectName: 'Song',
    projectData: SAVE_BASE64,
  });
});

test('Time travel lists the saved moments newest first, with the first files as one start', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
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
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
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
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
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
        sendId: expect.any(String) as string,
        repoName: 'my-tune',
        projectData: SAVE_BASE64,
        commitMessage: 'Faster',
      },
      token: 't1',
    });
  });
});

test('going back with unsaved changes asks first, and Go back without saving restores that moment', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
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

test('going back right after saving a moment asks nothing', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  fakeServer({ ...HISTORY, '/edit': { message: 'ok' } });
  const restore = vi.fn(() => Promise.resolve(undefined));
  await showPlanet({ shown: 'mine', restore: { restore } });
  await saveMomentInTimeTravel('Faster');

  fireEvent.click(
    await within(travelPanel()).findByRole('button', { name: 'Go back to “Added a loop”' }),
  );

  expect(screen.queryByRole('alertdialog')).toBeNull();
  await vi.waitFor(() => {
    expect(restore).toHaveBeenCalledWith(SAVE_BYTES);
  });
});

test('Undo my changes puts back the moment the project is at', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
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

const HIDDEN = {
  ...ROW,
  repoName: 'my-tune',
  projectName: 'My tune',
  remixedFrom: '',
  visible: 0,
};

test('Share on Planet sends the words, tags and picture others see', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  const calls = fakeServer({
    ...HISTORY,
    '/mine': { data: [HIDDEN] },
    '/details': { success: true },
    '/publish': { message: 'ok' },
    '/tagManifest': { success: true, data: {} },
  });
  const { planet } = await showPlanet({ shown: 'mine' });

  fireEvent.click(within(travelPanel()).getByRole('button', { name: 'Share on Planet…' }));
  // The form starts with the words Planet has already.
  const description = await screen.findByLabelText<HTMLTextAreaElement>('Description');
  expect(description.value).toBe('Drops');
  fireEvent.change(description, { target: { value: '' } });
  fireEvent.change(screen.getByLabelText('New tag'), { target: { value: 'drums' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
  await screen.findByText('Its blocks show in place of a picture.');
  fireEvent.click(screen.getByRole('button', { name: 'Share' }));

  await vi.waitFor(() => {
    expect(planet.readMemory().mine[0]?.isShown).toBe(true);
  });
  expect(calls.find((call) => call.path === '/details')?.body).toEqual({
    repoName: 'my-tune',
    projectName: 'My tune',
    description: '',
    tags: ['loop', 'calm', 'drums'],
  });
  expect(calls.find((call) => call.path === '/publish')?.body).toEqual({
    repoName: 'my-tune',
    thumbnail: null,
  });
});

test('a remix offers its changes to the project it came from', async () => {
  storeMemory({
    account: SIGNED_IN,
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
      updatedProjectData: SAVE_BASE64,
    });
  });
});

test('Remove from Planet says first that nobody else can open it, and only then removes it', async () => {
  storeMemory({ account: SIGNED_IN, mine: [{ ...TRACKED, isShown: true }] });
  const calls = fakeServer({ ...HISTORY, '/toggleVisibility': { success: true, visible: false } });
  const { planet } = await showPlanet({ shown: 'mine' });

  fireEvent.click(within(travelPanel()).getByRole('button', { name: 'Remove from Planet…' }));
  const question = screen.getByRole('alertdialog', { name: 'Remove from Planet?' });
  within(question).getByText(
    'After that, only you can open it. The link stops working for everyone else.',
  );
  expect(calls.some((call) => call.path === '/toggleVisibility')).toBe(false);
  fireEvent.click(within(question).getByRole('button', { name: 'Remove' }));

  await vi.waitFor(() => {
    expect(planet.readMemory().mine[0]?.isShown).toBe(false);
  });
});

test('Undo my changes does not show while the project is just as its moment has it', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  fakeServer(HISTORY);
  const readFile = () => Promise.resolve({ project: projectWithId('saved') });
  await showPlanet({ shown: 'mine', files: { readFile } });

  await within(travelPanel()).findByText('You are here');

  expect(within(travelPanel()).queryByRole('button', { name: 'Undo my changes' })).toBeNull();
});

test('when Planet has had too many calls, Time travel says so and not that nothing was saved', async () => {
  fakeServer({ ...HISTORY, '/commitHistory': { status: 429, json: {} } });
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  await showPlanet({ shown: 'mine' });

  await within(travelPanel()).findByText(
    'Too many at once. Wait a while, then try again. Showing what this browser kept.',
  );
  expect(within(travelPanel()).queryByText('No saved moments yet.')).toBeNull();
});

test('when Planet gives no offers list, Time travel does not claim that no one offered changes', async () => {
  fakeServer({ ...HISTORY, '/openPR': { status: 429, json: {} } });
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  await showPlanet({ shown: 'mine' });

  await within(travelPanel()).findByText('Faster drums');
  expect(within(travelPanel()).queryByText('No one has offered changes yet.')).toBeNull();
});
