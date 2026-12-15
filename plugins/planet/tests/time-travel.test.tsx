// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import {
  SAVE_BASE64,
  SAVE_BYTES,
  SHARED,
  fakeServer,
  showPlanet,
  storeMemory,
} from './show-planet';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

// The open project, p1, tracked on Planet as n1.
const TRACKED = { id: 'n1', title: 'My tune', ownerKey: 'secret', project: 'p1' };
const HISTORY = {
  '/planet/versions': {
    project: { ...SHARED, id: 'n1', title: 'My tune' },
    versions: [
      { number: 2, message: 'Added a loop', created: '2026-12-02T10:00:00.000Z' },
      { number: 1, message: '', created: '2026-12-01T10:00:00.000Z' },
    ],
  },
  '/planet/version': { number: 1, message: '', created: '', file: SAVE_BASE64 },
};

function openTimeTravel(): HTMLElement {
  fireEvent.click(screen.getByRole('menuitem', { name: 'Time travel…' }));
  return screen.getByRole('dialog', { name: 'Time travel' });
}

test('for a project not tracked yet, the globe menu offers Start tracking', async () => {
  fakeServer({});
  await showPlanet({ shown: 'menu' });

  expect(screen.getByRole('menuitem', { name: 'Start tracking…' })).toBeTruthy();
  expect(screen.queryByRole('menuitem', { name: 'Save this moment…' })).toBeNull();
});

test('for a tracked project, the globe menu offers Save this moment and Time travel', async () => {
  storeMemory({ mine: [TRACKED], remixOf: null });
  fakeServer({});
  await showPlanet({ shown: 'menu' });

  expect(screen.getByRole('menuitem', { name: 'Save this moment…' })).toBeTruthy();
  expect(screen.getByRole('menuitem', { name: 'Time travel…' })).toBeTruthy();
});

test('Save this moment sends the message and the save file with the owner key', async () => {
  storeMemory({ mine: [TRACKED], remixOf: null });
  const calls = fakeServer({ '/planet/save': { number: 3 } });
  const { notify } = await showPlanet({ shown: 'menu' });

  fireEvent.click(screen.getByRole('menuitem', { name: 'Save this moment…' }));
  fireEvent.change(screen.getByLabelText('What did you change?'), {
    target: { value: 'Faster drums' },
  });
  await screen.findByText('It is shared with no picture.');
  fireEvent.click(screen.getByRole('button', { name: 'Save moment' }));

  await vi.waitFor(() => {
    expect(notify).toHaveBeenCalled();
  });
  expect(calls.at(-1)).toEqual({
    path: '/planet/save?id=n1',
    body: { message: 'Faster drums', file: SAVE_BASE64, thumbnail: null, ownerKey: 'secret' },
  });
});

test('Time travel lists the saved moments newest first, the first as where it started', async () => {
  storeMemory({ mine: [TRACKED], remixOf: null });
  fakeServer(HISTORY);
  await showPlanet({ shown: 'menu' });

  const panel = openTimeTravel();

  const moments = await within(panel).findAllByRole('heading', { level: 3 });
  expect(moments.map((moment) => moment.textContent)).toEqual(['Added a loop', 'Where it started']);
});

test('Open this version hands its save file to the app’s own open path', async () => {
  storeMemory({ mine: [TRACKED], remixOf: null });
  const calls = fakeServer(HISTORY);
  const { openProject } = await showPlanet({ shown: 'menu' });

  fireEvent.click(await within(openTimeTravel()).findByRole('button', { name: 'Open version 1' }));

  await vi.waitFor(() => {
    expect(openProject).toHaveBeenCalledWith({ bytes: SAVE_BYTES, title: 'My tune' });
  });
  expect(calls.at(-1)?.path).toBe('/planet/version?id=n1&version=1');
});

test('Go back with changes not saved as a moment asks first, then puts the version in place', async () => {
  storeMemory({ mine: [TRACKED], remixOf: null });
  fakeServer(HISTORY);
  const restore = vi.fn(() => Promise.resolve(undefined));
  await showPlanet({ shown: 'menu', restore: { restore } });

  fireEvent.click(
    await within(openTimeTravel()).findByRole('button', { name: 'Go back to version 1' }),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Go back anyway' }));

  await vi.waitFor(() => {
    expect(restore).toHaveBeenCalledWith(SAVE_BYTES);
  });
});

test('Keep editing leaves the project as it is', async () => {
  storeMemory({ mine: [TRACKED], remixOf: null });
  fakeServer(HISTORY);
  const restore = vi.fn(() => Promise.resolve(undefined));
  await showPlanet({ shown: 'menu', restore: { restore } });

  fireEvent.click(
    await within(openTimeTravel()).findByRole('button', { name: 'Go back to version 1' }),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));

  expect(restore).not.toHaveBeenCalled();
  expect(screen.getByRole('dialog', { name: 'Time travel' })).toBeTruthy();
});

test('with Save points off, Go back says it needs that plugin', async () => {
  storeMemory({ mine: [TRACKED], remixOf: null });
  fakeServer(HISTORY);
  const { notify } = await showPlanet({ shown: 'menu' });

  fireEvent.click(
    await within(openTimeTravel()).findByRole('button', { name: 'Go back to version 1' }),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Go back anyway' }));

  await vi.waitFor(() => {
    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ words: expect.stringContaining('Save points') as unknown }),
    );
  });
});
