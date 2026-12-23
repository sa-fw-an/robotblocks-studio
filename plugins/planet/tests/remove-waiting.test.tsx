// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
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

function answer(words: string): void {
  const question = screen.getByRole('alertdialog', { name: 'Remove this save?' });
  fireEvent.click(within(question).getByRole('button', { name: words }));
}

test('Remove asks first, then a waiting moment goes and its changes count as unsaved', async () => {
  const { planet, api } = await showOffline(TRACKED);
  const drafts = await planet.openDrafts();
  const removeButton = () => within(travelPanel()).getByRole('button', { name: 'Remove' });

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

  fireEvent.click(within(actions).getByRole('button', { name: 'Remove' }));
  answer('Remove');

  await waitFor(() => {
    expect(planet.readMemory().mine).toEqual([]);
  });
  expect(await (await planet.openDrafts()).list()).toEqual([]);
});
