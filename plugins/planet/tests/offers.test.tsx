// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import {
  SAVE_BASE64,
  SAVE_BYTES,
  SIGNED_IN,
  TRACKED,
  fakeServer,
  saveMomentInTimeTravel,
  showPlanet,
  storeMemory,
} from './show-planet';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});

const HISTORY = { '/commitHistory': [] };
const OFFER = {
  pr: { number: 4, title: 'Update projectData.json from fork', created_at: '' },
  remixTitle: 'Louder',
  projectData: SAVE_BASE64,
};

test('changes others offered show under Time travel, each to open', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  fakeServer({ ...HISTORY, '/openPR': [OFFER] });
  const { openProject } = await showPlanet({ shown: 'mine' });

  const offers = await screen.findByRole('region', { name: 'Changes offered to you' });
  await within(offers).findByText('Louder');
  fireEvent.click(within(offers).getByRole('button', { name: 'Open' }));

  await vi.waitFor(() => {
    expect(openProject).toHaveBeenCalledWith({ bytes: SAVE_BYTES, title: 'Louder' });
  });
});

test('the card of a project says how many changes were offered to it', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  fakeServer({ ...HISTORY, '/openPR': [OFFER] });
  await showPlanet({ shown: 'mine' });

  expect(await screen.findByText('Changes offered: 1')).toBeDefined();
});

test('an offered change can be turned down, and leaves the list', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  const answers: Parameters<typeof fakeServer>[0] = { ...HISTORY, '/openPR': [OFFER] };
  const calls = fakeServer(answers);
  await showPlanet({ shown: 'mine' });

  const offers = await screen.findByRole('region', { name: 'Changes offered to you' });
  await within(offers).findByText('Louder');
  expect(within(offers).queryByText('No one has offered changes yet.')).toBeNull();
  answers['/openPR'] = [];
  answers['/closePR'] = { success: true };
  fireEvent.click(within(offers).getByRole('button', { name: 'Turn down' }));

  await within(offers).findByText('No one has offered changes yet.');
  expect(within(offers).queryByText('Louder')).toBeNull();
  expect(calls.find((call) => call.path === '/closePR')?.body).toEqual({
    repoName: 'my-tune',
    number: 4,
  });
});

test('an offer from a remix without a name or a maker has plain words, and says only when', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  const pr = { ...OFFER.pr, created_at: new Date().toISOString() };
  const named = { ...OFFER, pr: { ...pr, number: 5 }, remixMaker: 'ana' };
  // A server from before remix titles sends none.
  const unnamed = { pr, projectData: SAVE_BASE64 };
  fakeServer({ ...HISTORY, '/openPR': [unnamed, named] });
  await showPlanet({ shown: 'mine' });

  const offers = await screen.findByRole('region', { name: 'Changes offered to you' });
  await within(offers).findByText('Changes from a remix');

  expect(within(offers).getByText('just now')).toBeDefined();
  expect(within(offers).getByText('From ana, just now')).toBeDefined();
  expect(within(offers).queryByText(/projectData/)).toBeNull();
});

test('an offer opened in place of my project keeps it mine, so its changes can be saved', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  fakeServer({ ...HISTORY, '/openPR': [OFFER] });
  const { api, planet } = await showPlanet({ shown: 'mine' });

  const offers = await screen.findByRole('region', { name: 'Changes offered to you' });
  fireEvent.click(await within(offers).findByRole('button', { name: 'Open' }));

  await vi.waitFor(() => {
    expect(planet.readShown()).toBe('nothing');
  });
  expect(planet.readMemory().mine[0]?.project).toBe('p1');
  expect(planet.hasUnsavedChanges(api.program.read())).toBe(true);
});

test('saving a moment after opening an offer takes it, so it no longer waits', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  const calls = fakeServer({
    ...HISTORY,
    '/openPR': [OFFER],
    '/edit': { message: 'ok', sha: 's1' },
    '/closePR': { success: true },
  });
  const { planet } = await showPlanet({ shown: 'mine' });
  const closed = () => calls.filter((call) => call.path === '/closePR').map(({ body }) => body);
  fireEvent.click(await screen.findByRole('button', { name: 'Open' }));
  await vi.waitFor(() => {
    expect(planet.readShown()).toBe('nothing');
  });
  act(() => {
    planet.show('mine');
  });
  expect(closed()).toEqual([]);

  await saveMomentInTimeTravel('Louder');
  await saveMomentInTimeTravel('Louder still');

  expect(closed()).toEqual([{ repoName: 'my-tune', number: 4 }]);
});
