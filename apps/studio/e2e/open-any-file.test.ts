import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { chooseFromProjectMenu } from './project-menu-page';
import { withoutFilePickers } from './open-project-page';

// A MIDI file the MIDI exporter wrote for a golden test: a song of a few parts.
const SONG = readFileSync(new URL('../tests/golden/export-song.mid', import.meta.url));

// Import music, opened with the file already read: its parts listed and ready to add.
async function expectImportMusicWithParts(page: Page): Promise<Locator> {
  const tool = page.getByRole('dialog', { name: 'Import music' });
  await expect(tool).toBeVisible();
  await expect(tool.getByRole('status')).toHaveText('The file is read. Choose the parts to add.');
  await expect(tool.getByRole('button', { name: 'Add to project' })).toBeEnabled();
  return tool;
}

test('a MIDI file chosen with Open a file… opens Import music with its parts', async ({ page }) => {
  await openApp(page);
  await pickPreset(page, 'Studio');
  await withoutFilePickers(page);

  await chooseFromProjectMenu(page, 'Open…');
  await page.getByLabel('Open a file…').setInputFiles({
    name: 'song.mid',
    mimeType: 'audio/midi',
    buffer: SONG,
  });

  const tool = await expectImportMusicWithParts(page);
  await expect(page.getByRole('dialog', { name: 'Settings' })).toHaveCount(0);
  expect(await tool.getByRole('row').count()).toBeGreaterThan(1);
});

test('a MIDI file dropped on the window opens Import music with its parts', async ({ page }) => {
  await openApp(page);
  await pickPreset(page, 'Studio');

  const dataTransfer = await page.evaluateHandle(
    (bytes) => {
      const dropped = new DataTransfer();
      dropped.items.add(new File([new Uint8Array(bytes)], 'song.mid', { type: 'audio/midi' }));
      return dropped;
    },
    [...SONG],
  );
  await page.locator('.rbs-window').dispatchEvent('drop', { dataTransfer });

  await expectImportMusicWithParts(page);
});
