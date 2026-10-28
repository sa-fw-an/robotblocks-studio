import { expect, test } from '@playwright/test';
import {
  choosePalette,
  inWorkspace,
  middleOf,
  mouseDrag,
  openApp,
  paletteBlock,
  workspaceBlocks,
} from './app-page';

test('dragging note from the palette drops a note with a pitch inside, as v3 does, and one undo takes both back (04 §11.2)', async ({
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
