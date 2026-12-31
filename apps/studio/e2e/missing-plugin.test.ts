import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import type { ProjectBlock } from '@rbs/plugin-api';
import { openApp, pickPreset } from './app-page';
import { openFile } from './open-project-page';
import { expectPaletteOpen } from './palette-page';
import { workspace } from './workspace-page';

// A project whose stack holds this block.
function projectWith(block: ProjectBlock) {
  const blocks = {
    s1: { name: 'logic.start', inside: { do: 'a1' } },
    a1: { ...block, next: 'a2' },
    // This block is long, so it lies under the error's bubble.
    a2: { name: 'logic.print', slots: { value: { block: 'v1' } } },
    v1: { name: 'logic.plus', slots: { left: 'a long line of words', right: 'and one more' } },
  };
  return {
    ...{ format: 1, id: 'p_grey', title: 'Grey', app: '0.7.0' },
    ...{ created: '2026-11-03T00:00:00Z', modified: '2026-11-03T00:00:00Z' },
    ...{ plugins: [], settings: {}, pluginData: {}, assets: [] },
    ...{ stacks: [{ top: 's1', x: 40, y: 60 }], blocks },
  };
}

// Opens the app with a preset, then a project with this block.
async function openWithBlock(page: Page, preset: string, block: ProjectBlock): Promise<void> {
  await openApp(page);
  await pickPreset(page, preset);
  await openFile(page, {
    name: 'grey.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(projectWith(block))),
  });
}

test('Turn on beside a grey block brings its plugin, and the block then runs', async ({ page }) => {
  // The Art preset leaves the Web links plugin off.
  await openWithBlock(page, 'Art', { name: 'web-links.open-palette', slots: { palette: 'boxes' } });
  await page.getByRole('button', { name: 'Not now' }).click();
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  const failed = workspace(page).locator('.rbs-failure');
  await expect(failed).toContainText('This block needs the Web links plugin.');

  await failed.getByText('Turn on').click();
  await expect(workspace(page).locator('.is-placeholder')).toHaveCount(0);
  await expect(failed).toHaveCount(0);
  await page.getByRole('button', { name: 'Play', exact: true }).click();

  await expectPaletteOpen(page, 'Boxes');
  await expect(failed).toHaveCount(0);
});

test('a grey block from an old import opens as the block the app has now', async ({ page }) => {
  await openWithBlock(page, 'Studio', { name: 'old-app.openpalette', slots: { arg1: 'boxes' } });
  await page.getByRole('button', { name: 'Play', exact: true }).click();

  await expectPaletteOpen(page, 'Boxes');
});
