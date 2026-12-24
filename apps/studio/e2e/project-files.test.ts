import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp } from './app-page';
import { chooseFromProjectMenu } from './project-menu-page';
import { openSettingsSection } from './settings-page';
import { withoutFilePickers } from './open-project-page';
import { PHONES, roundedBox, smallControls, smallTextBoxes } from './phone-page';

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
  const { readFile } = await import('node:fs/promises');
  return {
    name: download.suggestedFilename(),
    bytes: [...(await readFile(await download.path()))],
  };
}

test('the project menu renames the project, and My Projects shows the new name', async ({
  page,
}) => {
  await openApp(page);

  await renameByTitle(page, 'Untitled project', 'Rain song');

  await chooseFromProjectMenu(page, 'Open…');
  await expect(page.getByRole('dialog', { name: 'My Projects' })).toContainText('Rain song');
});

for (const phone of PHONES) {
  test(`${phone.name}: the project menu keeps the toolbar's size and has big enough controls`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: phone.width, height: phone.height });
    await openApp(page);
    const toolbar = page.getByRole('banner', { name: 'Toolbar' });
    const before = await roundedBox(toolbar);

    await page.getByRole('button', { name: 'Untitled project, project menu' }).click();

    await expect(page.getByRole('textbox', { name: 'Project name' })).toBeFocused();
    expect((await roundedBox(toolbar)).height).toBe(before.height);
    expect(await smallControls(page)).toEqual([]);
    expect(await smallTextBoxes(page)).toEqual([]);
  });
}

test('Ctrl/Cmd+S downloads the project named after its title, where there are no file pickers', async ({
  page,
}) => {
  await openApp(page);
  await renameByTitle(page, 'Untitled project', 'Rain song');
  await withoutFilePickers(page);

  expect((await downloadWithKeys(page)).name).toBe('Rain song.rbs');
});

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

test('Install app shows in Settings only once the browser offers to install, and asks the browser', async ({
  page,
}) => {
  await openApp(page);
  const settings = await openSettingsSection(page, 'General');
  await expect(settings.getByRole('button', { name: 'Install app' })).toHaveCount(0);

  await page.evaluate(() => {
    const offer = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt: () => {
        document.body.dataset.installAsked = 'yes';
        return Promise.resolve();
      },
    });
    window.dispatchEvent(offer);
  });
  await settings.getByRole('button', { name: 'Install app' }).click();

  await expect(page.locator('body')).toHaveAttribute('data-install-asked', 'yes');
  await expect(settings.getByRole('button', { name: 'Install app' })).toHaveCount(0);
});
