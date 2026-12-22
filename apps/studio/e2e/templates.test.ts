import { expect, test } from '@playwright/test';
import { openApp } from './app-page';
import { inWorkspace, workspaceBlocks } from './workspace-page';
import { openExample } from './open-project-page';
import { choosePalette, paletteBlock } from './palette-page';
import { middleOf, mouseDrag } from './pointer-page';

test('dragging note from the palette drops a note with a pitch inside, and one undo takes both back', async ({
  page,
}) => {
  await openApp(page);
  await choosePalette(page, 'Rhythm');
  const note = paletteBlock(page, 'note: note 1/4, pitch sol 4');

  await mouseDrag(page, await middleOf(note), await inWorkspace(page, { x: 220, y: 160 }));

  await expect(workspaceBlocks(page)).toHaveCount(2);
  await expect(workspaceBlocks(page).first()).toHaveAccessibleName(/^note 1\/4/);
  await expect(workspaceBlocks(page).nth(1)).toHaveAccessibleName(/^pitch sol 4/);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(workspaceBlocks(page)).toHaveCount(0);
});

test('dragging ppp from the Volume palette drops a set volume of 10', async ({ page }) => {
  await openApp(page);
  await choosePalette(page, 'Volume');
  const ppp = paletteBlock(page, 'ppp: set volume 10');

  await mouseDrag(page, await middleOf(ppp), await inWorkspace(page, { x: 220, y: 160 }));

  await expect(workspaceBlocks(page)).toHaveCount(1);
  await expect(workspaceBlocks(page).first()).toHaveAccessibleName(/^set volume 10/);
});

test('the Action palette offers a ready do for each action in the project', async ({ page }) => {
  await openApp(page);
  await openExample(page, 'Turtle Graphics nested actions');
  await choosePalette(page, 'Action');
  await expect(paletteBlock(page, 'do spinner')).toHaveCount(1);
  await expect(paletteBlock(page, 'do square')).toHaveCount(1);
});
