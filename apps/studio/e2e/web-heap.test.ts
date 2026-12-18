import { expect, test } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { openFile } from './open-project-page';

// A Start block that loads a heap from this site and sends it back, saved as plain project data.
const HEAP_ROUND_TRIP = {
  format: 1,
  id: 'p_heap_round_trip',
  title: 'Heap round trip',
  created: '2026-12-17T00:00:00Z',
  modified: '2026-12-17T00:00:00Z',
  app: '0.9.0',
  plugins: [
    { name: 'data', version: 1 },
    { name: 'logic', version: 1 },
  ],
  settings: {},
  pluginData: {},
  assets: [],
  stacks: [{ top: 's1', x: 20, y: 20 }],
  blocks: {
    s1: { name: 'logic.start', inside: { do: 'a1' } },
    a1: { name: 'data.load-heap-from-web', slots: { address: '/scores.json' }, next: 'a2' },
    a2: { name: 'data.push', slots: { value: 4 }, next: 'a3' },
    a3: { name: 'data.save-heap-to-web', slots: { address: '/answer' } },
  },
};

test('a heap loaded from a page on this site is sent back to another page of it', async ({
  page,
}) => {
  await page.route('**/scores.json', (route) => route.fulfill({ json: [3, 'sol'] }));
  const sent = new Promise<string | null>((resolve) => {
    void page.route('**/answer', async (route) => {
      resolve(route.request().postData());
      await route.fulfill({ status: 200, body: '' });
    });
  });
  await openApp(page);
  await pickPreset(page, 'Studio');
  await openFile(page, {
    name: 'heap-round-trip.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(HEAP_ROUND_TRIP)),
  });

  await page.getByRole('button', { name: 'Play', exact: true }).click();

  expect(await sent).toBe('[3,"sol",4]');
});
