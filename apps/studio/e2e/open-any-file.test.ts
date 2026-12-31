import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { chooseFromProjectMenu } from './project-menu-page';
import { withoutFilePickers } from './open-project-page';

// A MIDI file the MIDI exporter wrote for a golden test: a song of a few parts.
const SONG = readFileSync(new URL('../tests/golden/export-song.mid', import.meta.url));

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

  const tool = page.getByRole('dialog', { name: 'Import music' });
  await expect(tool.getByRole('status')).toHaveText('File read. Choose the parts to add.');
  await expect(tool.getByRole('button', { name: 'Add to project' })).toBeEnabled();
  await expect(page.getByRole('dialog', { name: 'Settings' })).toHaveCount(0);
  expect(await tool.getByRole('row').count()).toBeGreaterThan(1);
});
