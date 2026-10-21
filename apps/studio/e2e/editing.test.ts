import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import {
  choosePalette,
  inWorkspace,
  middleOf,
  mouseDrag,
  openApp,
  workspace,
  workspaceBlocks,
} from './app-page';

function politeWords(page: Page): Promise<string> {
  return page.getByRole('status').first().innerText();
}

// Picks a palette block up with Enter and drops it on the first spot offered.
async function addWithKeyboard(page: Page, label: string): Promise<void> {
  await page.getByRole('button', { name: label, exact: true }).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
}

test('Screen reader announces block name, slot values and where a block will drop.', async ({
  page,
}) => {
  await openApp(page);
  await choosePalette(page, 'Action');
  await addWithKeyboard(page, 'start');
  await choosePalette(page, 'Flow');

  await page.getByRole('button', { name: 'repeat 4', exact: true }).focus();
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
    await middleOf(page.getByRole('button', { name: 'repeat 4', exact: true })),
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
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('menuitem', { name: 'Save to a file' }).click();
  const path = await (await download).path();
  const { readFile } = await import('node:fs/promises');
  return readFile(path);
}

test('Save → reopen gives an identical project (byte-for-byte after re-save).', async ({
  page,
}) => {
  await openApp(page);
  await choosePalette(page, 'Action');
  await addWithKeyboard(page, 'start');
  await choosePalette(page, 'Flow');
  await addWithKeyboard(page, 'repeat 4');
  await expect(page.getByText('Saved', { exact: true }).first()).toBeVisible();
  const saved = await saveToFile(page);

  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('menuitem', { name: 'My projects…' }).click();
  await page.getByLabel('Open a file…').setInputFiles({
    name: 'project.rbs',
    mimeType: 'application/zip',
    buffer: saved,
  });
  await page.getByRole('button', { name: 'Replace it' }).click();
  await expect(page.getByRole('dialog', { name: 'My Projects' })).toHaveCount(0);
  await expect(workspaceBlocks(page)).toHaveCount(2);

  expect((await saveToFile(page)).equals(saved)).toBe(true);
});
