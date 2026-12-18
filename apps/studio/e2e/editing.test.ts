import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp } from './app-page';
import { chooseFromProjectMenu } from './project-menu-page';
import { openFile, withoutFilePickers } from './open-project-page';
import { inWorkspace, workspace, workspaceBlocks } from './workspace-page';
import { choosePaletteWithKeys, paletteBlock } from './palette-page';
import { middleOf, mouseDrag } from './pointer-page';
import { politeWords } from './notification-page';

// Goes to a palette's first block with the keyboard, picks it up with Enter and drops it on the first spot offered.
async function addFirstBlockWithKeyboard(page: Page, palette: string): Promise<void> {
  await choosePaletteWithKeys(page, palette);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
}

test('Screen reader announces block name, slot values and where a block will drop.', async ({
  page,
}) => {
  await openApp(page);
  await addFirstBlockWithKeyboard(page, 'Action');
  await choosePaletteWithKeys(page, 'Flow');

  await expect(paletteBlock(page, 'repeat 4')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect.poll(() => politeWords(page)).toContain('Moving repeat');
  const firstSpot = await politeWords(page);
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => politeWords(page)).not.toBe(firstSpot);
  await page.keyboard.press('Enter');

  const repeat = workspace(page).getByRole('treeitem', { name: /^repeat 4,/ });
  await expect(repeat).toBeFocused();
  await expect(repeat).toHaveAccessibleName(/^repeat 4, holder/);
  await page.keyboard.press('ArrowRight');
  await expect(page.locator(':focus')).toHaveAccessibleName('times: 4');
  expect(firstSpot).toMatch(/inside start|after start|new stack here/);
});

test('One drag = one undo step. Picker edits are one step each.', async ({ page }) => {
  await openApp(page);
  const undo = page.getByRole('button', { name: 'Undo' });
  await mouseDrag(
    page,
    await middleOf(paletteBlock(page, 'repeat 4')),
    await inWorkspace(page, { x: 200, y: 160 }),
  );
  const times = workspace(page).getByRole('button', { name: 'times: 4' });

  await times.click();
  await page.getByRole('dialog').getByRole('textbox').fill('7');
  await page.getByRole('dialog').getByRole('button', { name: 'OK' }).click();
  await workspace(page).getByRole('button', { name: 'times: 7' }).click();
  await page.getByRole('dialog').getByRole('textbox').fill('9');
  await page.getByRole('dialog').getByRole('button', { name: 'OK' }).click();
  await expect(workspace(page).getByRole('button', { name: 'times: 9' })).toBeVisible();

  await undo.click();
  await expect(workspace(page).getByRole('button', { name: 'times: 7' })).toBeVisible();
  await undo.click();
  await expect(times).toBeVisible();
  await undo.click();
  await expect(workspaceBlocks(page)).toHaveCount(0);
  await expect(undo).toBeDisabled();
});

async function saveToFile(page: Page): Promise<Buffer> {
  await withoutFilePickers(page);
  const download = page.waitForEvent('download');
  await chooseFromProjectMenu(page, 'Save');
  const path = await (await download).path();
  const { readFile } = await import('node:fs/promises');
  return readFile(path);
}

test('Save → reopen gives an identical project (byte-for-byte after re-save).', async ({
  page,
}) => {
  await openApp(page);
  await addFirstBlockWithKeyboard(page, 'Action');
  await addFirstBlockWithKeyboard(page, 'Flow');
  await expect(page.getByText('Saved', { exact: true }).first()).toBeVisible();
  const saved = await saveToFile(page);

  await openFile(page, {
    name: 'project.rbs',
    mimeType: 'application/zip',
    buffer: saved,
  });
  await page.getByRole('button', { name: 'Replace it' }).click();
  await expect(page.getByRole('dialog', { name: 'My Projects' })).toHaveCount(0);
  await expect(workspaceBlocks(page)).toHaveCount(2);

  expect((await saveToFile(page)).equals(saved)).toBe(true);
});

test('The trash shows a picture of each deleted stack, and Restore puts one back.', async ({
  page,
}) => {
  await openApp(page);
  await paletteBlock(page, 'repeat 4').click();
  await workspace(page).getByRole('treeitem').focus();
  await page.keyboard.press('Delete');
  await page.getByRole('button', { name: 'Trash' }).click();

  const item = page.getByRole('region', { name: 'Trash' }).getByRole('listitem');
  await expect(item).toHaveAccessibleName('repeat, 1 block, deleted just now');
  await expect(item.locator('.rbs-trash-picture .rbs-block')).toHaveCount(1);
  await item.getByRole('button', { name: 'Restore' }).click();
  await expect(workspaceBlocks(page)).toHaveCount(1);
});
