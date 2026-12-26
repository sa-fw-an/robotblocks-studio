import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import type { ProjectBlock } from '@rbs/plugin-api';
import { openApp, pickPreset } from './app-page';
import { openFile } from './open-project-page';
import { expectPaletteOpen } from './palette-page';
import { workspace } from './workspace-page';

// Opens a project whose stack holds this block, with a preset picked.
async function openStackWith(page: Page, preset: string, block: ProjectBlock): Promise<void> {
  const blocks = {
    s1: { name: 'logic.start', inside: { do: 'a1' } },
    // The block below is long, so it lies under the error's bubble.
    a2: { name: 'logic.print', slots: { value: { block: 'v1' } } },
    v1: { name: 'logic.plus', slots: { left: 'a long line of words', right: 'and one more' } },
    a1: { ...block, next: 'a2' },
  };
  const project = {
    ...{ format: 1, id: 'p_grey', title: 'Grey', app: '0.7.0' },
    ...{ created: '2026-11-03T00:00:00Z', modified: '2026-11-03T00:00:00Z' },
    ...{ plugins: [], settings: {}, pluginData: {}, assets: [] },
    ...{ stacks: [{ top: 's1', x: 40, y: 60 }], blocks },
  };
  await openApp(page);
  await pickPreset(page, preset);
  await openFile(page, {
    name: 'grey.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(project)),
  });
}

async function closeAndPlay(page: Page, closeWords: string): Promise<void> {
  await page.getByRole('button', { name: closeWords }).click();
  await page.getByRole('button', { name: 'Play', exact: true }).click();
}

test('Turn on beside a grey block brings its plugin, and the block then runs', async ({ page }) => {
  // The Art preset leaves the Web links plugin off.
  await openStackWith(page, 'Art', { name: 'web-links.open-palette', slots: { palette: 'boxes' } });
  await closeAndPlay(page, 'Not now');
  const failed = workspace(page).locator('.rbs-failure');
  await expect(failed).toContainText('This block needs the Web links plugin.');

  await failed.getByText('Turn on').click();
  await expect(workspace(page).locator('.is-placeholder')).toHaveCount(0);
  await expect(failed).toHaveCount(0);
  await page.getByRole('button', { name: 'Play', exact: true }).click();

  await expectPaletteOpen(page, 'Boxes');
  await expect(failed).toHaveCount(0);
});

test("a block this app doesn't have says to delete it", async ({ page }) => {
  await openStackWith(page, 'Art', { name: 'old-app.displaygrid' });
  await closeAndPlay(page, 'OK, close');

  await expect(workspace(page).locator('.rbs-failure')).toHaveText(
    "This app doesn't have this block. Delete it or use another block.",
  );
});

test('a grey block from an old import opens as the block the app has now', async ({ page }) => {
  await openStackWith(page, 'Studio', { name: 'old-app.openpalette', slots: { arg1: 'boxes' } });
  await page.getByRole('button', { name: 'Play', exact: true }).click();

  await expectPaletteOpen(page, 'Boxes');
});
