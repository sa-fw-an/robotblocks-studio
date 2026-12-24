// @vitest-environment happy-dom
import { cleanup, fireEvent, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { Project } from '@rbs/plugin-api';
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

const ONE = { sha: 'm1', commit: { message: 'One', author: { date: '2026-12-03T10:00:00Z' } } };

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

test('a moment with nothing drawn shows its first blocks and says how many it has', async () => {
  URL.createObjectURL = vi.fn(() => 'blob:blocks');
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  fakeServer({ '/commitHistory': [ONE], '/getProjectDataAtCommit': SAVE_BASE64 });
  const project = {
    ...projectWithId('p2'),
    blocks: { low: { name: 'a.low' }, high: { name: 'a.high' } },
    stacks: [
      { top: 'low', x: 0, y: 90 },
      { top: 'high', x: 0, y: 10 },
    ],
  };
  const blocksPicture = vi.fn((shown: Project) => `<svg>${shown.title}</svg>`);
  await showPlanet({
    shown: 'mine',
    files: { readFile: () => Promise.resolve({ project }), blocksPicture },
  });

  expect((await within(travelPanel()).findAllByText('Blocks: 2')).length).toBeGreaterThan(0);
  expect(blocksPicture.mock.calls[0]?.[0].stacks).toEqual([{ top: 'high', x: 0, y: 0 }]);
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
