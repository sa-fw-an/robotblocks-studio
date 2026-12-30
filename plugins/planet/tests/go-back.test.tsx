// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import {
  SAVE_BASE64,
  SIGNED_IN,
  TRACKED,
  fakeServer,
  projectWithId,
  showPlanet,
  storeMemory,
  travelPanel,
} from './show-planet';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

const momentOf = (sha: string, message: string) => ({
  sha,
  commit: { message, author: { date: '2026-12-02T10:00:00Z' } },
});
const HISTORY = {
  '/commitHistory': [
    momentOf('s3', 'Faster drums'),
    momentOf('s2', 'Added a loop'),
    momentOf('s1', 'Slow drums'),
    momentOf('s0', 'Add metaData.json'),
  ],
  '/getProjectDataAtCommit': SAVE_BASE64,
  '/openPR': [],
};

test('after Save and go back, Undo leads to the moment just saved', async () => {
  storeMemory({ account: SIGNED_IN, mine: [{ ...TRACKED, here: 's2' }] });
  fakeServer({ ...HISTORY, '/edit': { message: 'ok', sha: 's4' } });
  const before = projectWithId('p1');
  const older = { ...before, stacks: [{ top: 'b1', x: 0, y: 0 }] };
  const { planet, undoTo } = await showPlanet({
    shown: 'mine',
    restore: { restore: () => undoTo(older).then(() => undefined) },
  });

  fireEvent.click(
    await within(travelPanel()).findByRole('button', { name: 'Go back to “Slow drums”' }),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Save a moment first' }));
  fireEvent.change(screen.getByLabelText('What did you change?'), { target: { value: 'New' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save and go back' }));

  await vi.waitFor(() => {
    expect(planet.readMemory().mine[0]?.here).toBe('s1');
  });
  expect(planet.places.find(before)?.here).toBe('s4');
});

test('when another project opens while going back, it says so', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  fakeServer(HISTORY);
  await showPlanet({
    shown: 'mine',
    restore: { restore: () => Promise.resolve('otherOpen') },
  });

  fireEvent.click(
    await within(travelPanel()).findByRole('button', { name: 'Go back to “Added a loop”' }),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Go back without saving' }));

  expect(await screen.findByText('Another project is open now, so nothing changed.')).toBeDefined();
});

test('a change made while the moment is fetched stays, and it says so', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  fakeServer(HISTORY);
  const restore = vi.fn(() => Promise.resolve(undefined));
  const { openOther } = await showPlanet({ shown: 'mine', restore: { restore } });
  fireEvent.click(
    await within(travelPanel()).findByRole('button', { name: 'Go back to “Added a loop”' }),
  );

  fireEvent.click(screen.getByRole('button', { name: 'Go back without saving' }));
  // The same project as a new object, as every edit makes it.
  openOther('p1');

  expect(await screen.findByText(/^Your project changed meanwhile/)).toBeTruthy();
  expect(restore).not.toHaveBeenCalled();
});
