// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { whenNotSending } from '../draft-sync';
import {
  SIGNED_IN,
  TRACKED,
  fakeServer,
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

const WAITING = { ...TRACKED, repoName: 'waiting-1', account: null, ownerKey: null };

async function showOffline(mine: typeof TRACKED | typeof WAITING) {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  storeMemory({ account: SIGNED_IN, mine: [mine] });
  fakeServer({});
  const shown = await showPlanet({ shown: 'mine' });
  await saveMomentInTimeTravel('Moment A');
  await within(travelPanel()).findByText('Moment A');
  return shown;
}

function answer(words: string, title = 'Remove this save?'): void {
  const question = screen.getByRole('alertdialog', { name: title });
  fireEvent.click(within(question).getByRole('button', { name: words }));
}

test('Remove asks first, then a waiting moment goes and its changes count as unsaved', async () => {
  const { planet, api } = await showOffline(TRACKED);
  const drafts = await planet.openDrafts();
  const removeButton = () =>
    within(travelPanel()).getByRole('button', { name: 'Remove: Moment A' });

  fireEvent.click(removeButton());
  answer('Keep it');
  expect(await drafts.list()).toHaveLength(1);
  fireEvent.click(removeButton());
  answer('Remove');

  await waitFor(() => {
    expect(within(travelPanel()).queryByText('Moment A')).toBeNull();
  });
  expect(await drafts.list()).toEqual([]);
  expect(planet.readMemory().mine[0]?.here).toBeNull();
  expect(planet.hasUnsavedChanges(api.program.read())).toBe(true);
});

test('Remove on a project that waits to be made stops tracking it, with all its moments', async () => {
  const { planet } = await showOffline(WAITING);
  const actions = within(travelPanel()).getByRole('group', { name: WAITING.title });
  expect(within(actions).queryByRole('button', { name: 'Share on Planet…' })).toBeNull();

  fireEvent.click(within(actions).getByRole('button', { name: 'Remove' }));
  answer('Remove', 'Remove this project?');

  await waitFor(() => {
    expect(planet.readMemory().mine).toEqual([]);
  });
  expect(await (await planet.openDrafts()).list()).toEqual([]);
});

test('a moment that went to Planet while Remove was asking is not said to be removed', async () => {
  const { planet } = await showOffline(TRACKED);
  fireEvent.click(within(travelPanel()).getByRole('button', { name: 'Remove: Moment A' }));

  const drafts = await planet.openDrafts();
  for (const { id } of await drafts.list()) await drafts.remove(id);
  answer('Remove');

  expect(await screen.findByText(/It already went to Planet/)).toBeTruthy();
});

test('Remove leaves a moment that is being sent now', async () => {
  const { planet } = await showOffline(TRACKED);
  let endSending = () => {};
  const sending = whenNotSending(planet, () => new Promise<void>((end) => (endSending = end)));
  fireEvent.click(within(travelPanel()).getByRole('button', { name: 'Remove: Moment A' }));
  answer('Remove');

  expect(await screen.findByText(/It already went to Planet/)).toBeTruthy();
  expect(await (await planet.openDrafts()).list()).toHaveLength(1);
  endSending();
  await sending;
});

test('after Remove, the project is at the moment saved before, and the focus stays on the page', async () => {
  const { planet } = await showOffline(TRACKED);
  await saveMomentInTimeTravel('Moment B');
  fireEvent.click(await within(travelPanel()).findByRole('button', { name: 'Remove: Moment B' }));
  answer('Remove');

  await waitFor(() => {
    expect(within(travelPanel()).queryByText('Moment B')).toBeNull();
  });
  const [first] = await (await planet.openDrafts()).list();
  expect(planet.readMemory().mine[0]?.here).toBe(first?.id);
  expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true);
});
