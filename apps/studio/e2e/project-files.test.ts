import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp } from './app-page';
import { withoutFilePickers } from './open-project-page';

async function renameByTitle(page: Page, from: string, to: string): Promise<void> {
  await page.getByRole('button', { name: `${from}, project menu` }).click();
  await page
    .getByRole('dialog', { name: 'Project' })
    .getByRole('textbox', { name: 'Project name' })
    .fill(to);
  await page.keyboard.press('Enter');
  await expect(page.locator('.rbs-title-words')).toHaveText(to);
  await expect(page.getByRole('button', { name: `${to}, project menu` })).toBeFocused();
}

async function downloadWithKeys(page: Page): Promise<{ name: string; bytes: number[] }> {
  const downloading = page.waitForEvent('download');
  await page.keyboard.press('ControlOrMeta+s');
  const download = await downloading;
  return {
    name: download.suggestedFilename(),
    bytes: [...(await readFile(await download.path()))],
  };
}

// Chrome's real pickers are drawn by the computer, so these hand over a file in the page's own private folder.
async function fakePickersWith(page: Page, bytes: number[]): Promise<void> {
  await page.evaluate(async (fileBytes) => {
    const folder = await navigator.storage.getDirectory();
    const handle = await folder.getFileHandle('Rain.rbs', { create: true });
    const writable = await handle.createWritable();
    await writable.write(new Uint8Array(fileBytes));
    await writable.close();
    Object.assign(window, {
      showOpenFilePicker: () => Promise.resolve([handle]),
      showSaveFilePicker: () => Promise.reject(new DOMException('Closed', 'AbortError')),
    });
  }, bytes);
}

function readPickedFile(page: Page): Promise<number[]> {
  return page.evaluate(async () => {
    const folder = await navigator.storage.getDirectory();
    const file = await (await folder.getFileHandle('Rain.rbs')).getFile();
    return [...new Uint8Array(await file.arrayBuffer())];
  });
}

test('with file pickers, Ctrl/Cmd+O keeps the opened file and Ctrl/Cmd+S writes back to it', async ({
  page,
}) => {
  await openApp(page);
  await renameByTitle(page, 'Untitled project', 'Rain');
  await withoutFilePickers(page);
  const saved = await downloadWithKeys(page);
  expect(saved.name).toBe('Rain.rbs');
  await fakePickersWith(page, saved.bytes);
  await renameByTitle(page, 'Rain', 'Not saved');

  await page.keyboard.press('ControlOrMeta+o');
  await expect(page.locator('.rbs-title-words')).toHaveText('Rain');
  await renameByTitle(page, 'Rain', 'Rain again');
  await page.keyboard.press('ControlOrMeta+s');

  // Reading fails for a moment while Chrome swaps the new file in, and only toPass tries again after an error.
  await expect(async () => {
    expect(await readPickedFile(page)).not.toEqual(saved.bytes);
  }).toPass({ timeout: 5000 });
});
