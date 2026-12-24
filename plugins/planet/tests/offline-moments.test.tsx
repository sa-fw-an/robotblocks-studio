// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import {
  SIGNED_IN,
  TRACKED,
  fakeServer,
  saveMomentInTimeTravel,
  showPlanet,
  storeMemory,
  travelPanel,
} from './show-planet';
import type { Call } from './show-planet';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});

const VERSIONS = {
  '/commitHistory': [],
  '/openPR': [],
  '/getProjectData': { status: 404, json: {} },
};

test('offline, Track my project waits, and the project is made once the browser is back online', async () => {
  storeMemory({ account: SIGNED_IN, mine: [] });
  const onLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  const calls = fakeServer({ '/create': { success: true, repository: 'Song' } });
  const { planet, notify } = await showPlanet({ shown: 'menu' });
  fireEvent.click(screen.getByRole('menuitem', { name: 'Track my project…' }));
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Song' } });
  await screen.findByText('Its blocks show in place of a picture.');
  fireEvent.click(screen.getByRole('button', { name: 'Start tracking' }));
  await vi.waitFor(() => {
    expect(planet.readMemory().mine[0]).toMatchObject({ title: 'Song', account: null });
  });
  expect(calls).toEqual([]);
  expect(await (await planet.openDrafts()).list()).toMatchObject([{ username: 'ana' }]);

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
  expect(planet.readMemory().mine[0]).toMatchObject({ repoName: 'Song', account: 'ana' });
});

test('offline, a saved moment waits in Time travel until the browser is back online', async () => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  storeMemory({
    account: SIGNED_IN,
    mine: [{ ...TRACKED, recent: [{ sha: 's1', message: 'Start', created: '' }] }],
  });
  fakeServer({});
  await showPlanet({ shown: 'mine' });

  fireEvent.click(within(travelPanel()).getByRole('button', { name: 'Save this moment…' }));
  fireEvent.change(screen.getByLabelText('What did you change?'), {
    target: { value: 'On the bus' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save moment' }));

  expect(await within(travelPanel()).findByText('Waits to go online')).toBeTruthy();
  expect(within(travelPanel()).getByText('On the bus')).toBeTruthy();
});

function sentMessages(calls: Call[]) {
  const edits = calls.filter((call) => call.path === '/edit');
  return edits.map((call) => (call.body as { commitMessage: string }).commitMessage);
}

test('a moment that waits goes to Planet before a newer one, so the newest work stays the newest', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  const { planet } = await showPlanet({ shown: 'mine' });
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('no server')));
  await saveMomentInTimeTravel('Moment A');
  expect(await (await planet.openDrafts()).list()).toHaveLength(1);

  // The server is back, and the browser never noticed it was away.
  const calls = fakeServer({ ...VERSIONS, '/edit': { message: 'ok' } });
  await saveMomentInTimeTravel('Moment B');

  await vi.waitFor(() => {
    expect(sentMessages(calls)).toEqual(['Moment A', 'Moment B']);
  });
  expect(await (await planet.openDrafts()).list()).toEqual([]);
});

test('a project whose answer was lost stays with who tracked it, also after they signed out', async () => {
  storeMemory({ account: SIGNED_IN, mine: [] });
  const { planet } = await showPlanet({ shown: 'menu' });
  vi.stubGlobal('fetch', (url: string) => {
    if (!url.includes('/create')) return Promise.resolve(Response.json([]));
    planet.remember((memory) => ({ ...memory, account: null }));
    return Promise.reject(new TypeError('the answer was lost'));
  });
  fireEvent.click(screen.getByRole('menuitem', { name: 'Track my project…' }));
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Song' } });
  await screen.findByText('Its blocks show in place of a picture.');
  fireEvent.click(screen.getByRole('button', { name: 'Start tracking' }));

  await vi.waitFor(async () => {
    expect(await (await planet.openDrafts()).list()).toMatchObject([{ username: 'ana' }]);
  });
});

test('a moment that got no answer is sent again as the same one', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  const { planet } = await showPlanet({ shown: 'mine' });
  const sent: unknown[] = [];
  vi.stubGlobal('fetch', (url: string, options: { body: string }) => {
    if (!url.includes('/edit')) return Promise.resolve(Response.json([]));
    const { sendId } = JSON.parse(options.body) as { sendId: unknown };
    sent.push(sendId);
    if (sent.length === 1) return Promise.reject(new TypeError('the answer was lost'));
    return Promise.resolve(Response.json({ sha: 's2' }));
  });
  await saveMomentInTimeTravel('Moment A');

  window.dispatchEvent(new Event('online'));

  await vi.waitFor(async () => {
    expect(await (await planet.openDrafts()).list()).toEqual([]);
  });
  expect(sent).toEqual([expect.any(String), sent[0]]);
});

test('while an older moment can not go, a newer one waits behind it', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  const { planet } = await showPlanet({ shown: 'mine' });
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('no server')));
  await saveMomentInTimeTravel('Moment A');

  fakeServer({ ...VERSIONS, '/edit': { status: 429, json: {} } });
  await saveMomentInTimeTravel('Moment B');

  const drafts = await (await planet.openDrafts()).list();
  expect(drafts.map((draft) => draft.kind === 'version' && draft.message)).toEqual([
    'Moment A',
    'Moment B',
  ]);
});

test('a moment that is too big to go does not hold up the newer ones, and is kept', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  const { planet, notify } = await showPlanet({ shown: 'mine' });
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('no server')));
  await saveMomentInTimeTravel('Moment A');
  let edits = 0;
  vi.stubGlobal('fetch', (url: string) => {
    if (url.includes('/edit')) edits += 1;
    const isTooBig = url.includes('/edit') && edits === 1;
    return Promise.resolve(Response.json([], { status: isTooBig ? 413 : 200 }));
  });

  await saveMomentInTimeTravel('Moment B');

  expect(edits).toBe(2);
  const drafts = await (await planet.openDrafts()).list();
  expect(drafts.map((draft) => draft.kind === 'version' && draft.message)).toEqual(['Moment A']);
  expect(notify).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      words: 'The project is too big to share. Try it with fewer sounds or pictures.',
      kind: 'warning',
    }),
  );
});

test('when the drafts can not be opened, Time travel still shows the versions, and they are opened again later', async () => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  fakeServer({
    ...VERSIONS,
    '/commitHistory': [{ sha: 's2', commit: { message: 'Added a loop', author: { date: '' } } }],
  });
  const { planet } = await showPlanet({ shown: 'nothing' });
  const { indexedDB } = globalThis;
  vi.stubGlobal('indexedDB', {
    open: () => {
      throw new DOMException('no storage', 'UnknownError');
    },
  });

  act(() => {
    planet.show('mine');
  });

  expect(await within(travelPanel()).findByText('Added a loop')).toBeTruthy();
  vi.stubGlobal('indexedDB', indexedDB);
  expect(await (await planet.openDrafts()).list()).toEqual([]);
});
