// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { SIGNED_IN, TRACKED, fakeServer, showPlanet, storeMemory } from './show-planet';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

async function showMine(count: number) {
  const mine = Array.from({ length: count }, (_each, index) => ({
    ...TRACKED,
    repoName: `tune-${String(index)}`,
    title: `Tune ${String(index)}`,
  }));
  storeMemory({ account: SIGNED_IN, mine });
  fakeServer({ '/commitHistory': [], '/openPR': [] });
  await showPlanet({ shown: 'mine' });
}

test('with many projects, My projects has a search box that keeps the matching titles', async () => {
  await showMine(7);
  fireEvent.change(screen.getByRole('searchbox', { name: 'Find in my projects' }), {
    target: { value: 'tune 3' },
  });

  expect(screen.getAllByRole('button', { name: /Tune \d/ })).toHaveLength(1);
});

test('with a few projects there is no search box', async () => {
  await showMine(6);

  expect(screen.queryByRole('searchbox')).toBeNull();
});
