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

test('a picked project has a way back to My projects, which gives its card the focus', async () => {
  await showMine(7);
  const card = screen.getByRole('button', { name: /Tune 3/ });
  fireEvent.click(card);
  const back = document.querySelector<HTMLElement>('.planet-back-to-list');
  expect(document.activeElement).toBe(back);

  if (back !== null) fireEvent.click(back);

  expect(document.querySelector('.planet-back-to-list')).toBeNull();
  expect(document.activeElement).toBe(card);
});
