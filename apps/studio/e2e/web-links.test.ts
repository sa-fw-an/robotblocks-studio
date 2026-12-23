import { expect, test } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { openFile } from './open-project-page';
import { paletteTree } from './palette-page';
import { openToolsList } from './tool-page';

// A Start block that opens the Boxes palette, as plain project data. Not Flow, which starts open.
const OPENS_BOXES = {
  format: 1,
  id: 'p_opens_boxes',
  title: 'Opens Boxes',
  created: '2026-12-17T00:00:00Z',
  modified: '2026-12-17T00:00:00Z',
  app: '0.9.0',
  plugins: [
    { name: 'logic', version: 1 },
    { name: 'web-links', version: 1 },
  ],
  settings: {},
  pluginData: {},
  assets: [],
  stacks: [{ top: 's1', x: 40, y: 40 }],
  blocks: {
    s1: { name: 'logic.start', inside: { do: 'a1' } },
    a1: { name: 'web-links.open-palette', slots: { palette: 'boxes' } },
  },
};

test('the open palette block opens the side panel at the palette it names', async ({ page }) => {
  await openApp(page);
  await pickPreset(page, 'Studio');
  await openFile(page, {
    name: 'opens-boxes.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(OPENS_BOXES)),
  });
  await openToolsList(page);

  await page.getByRole('button', { name: 'Play', exact: true }).click();

  await expect(
    paletteTree(page).getByRole('treeitem', { name: /^Boxes/, level: 2 }),
  ).toHaveAttribute('aria-expanded', 'true');
});
