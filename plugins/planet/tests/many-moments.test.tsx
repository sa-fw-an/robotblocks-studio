// @vitest-environment happy-dom
import { cleanup, fireEvent, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import {
  SIGNED_IN,
  TRACKED,
  fakeServer,
  showPlanet,
  storeMemory,
  travelPanel,
} from './show-planet';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

test('many moments show a few at a time', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  const many = Array.from({ length: 10 }, (_each, index) => ({
    sha: `m${String(index)}`,
    commit: { message: `Moment ${String(index)}`, author: { date: '2026-12-03T10:00:00Z' } },
  }));
  fakeServer({ '/commitHistory': many });
  await showPlanet({ shown: 'mine' });

  expect(await within(travelPanel()).findAllByRole('listitem')).toHaveLength(6);
  fireEvent.click(within(travelPanel()).getByRole('button', { name: 'Show more' }));

  expect(within(travelPanel()).getAllByRole('listitem')).toHaveLength(10);
});
