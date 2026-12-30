import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { openFile } from './open-project-page';
import { workspaceBlocks } from './workspace-page';
import { readRecording, recordSoundAndDrawing } from './stage-page';

// A page the old app saved as HTML: drums and a melody of do and sol, in a forever loop.
const BEAT_PAGE = readFileSync(
  new URL('../../../plugins/import-old-project/tests/files/beat-factor-fun.html', import.meta.url),
);

// A start block holding one old block this app has no block for.
const UNMAPPED_PROJECT = JSON.stringify([
  [0, ['start', {}], 100, 100, [null, 1, null]],
  [1, ['displaygrid', {}], 0, 0, [0, null]],
]);

const PAGE_FILE = { name: 'beat-factor-fun.html', mimeType: 'text/html', buffer: BEAT_PAGE };

// The Studio preset has the old-project importer on, with the music, drums and logic it opens into.
async function openStudio(page: Page): Promise<void> {
  await recordSoundAndDrawing(page);
  await openApp(page);
  await pickPreset(page, 'Studio');
}

// Its melody plays the default synth, whose notes start oscillators the page can count.
async function countNoteStarts(page: Page): Promise<number> {
  const recording = await readRecording(page);
  return recording.noteStarts.length;
}

async function expectPlaysWithoutRedBlocks(page: Page): Promise<void> {
  await expect(workspaceBlocks(page)).not.toHaveCount(0);
  await page.getByRole('button', { name: 'Play', exact: true }).click();

  await expect.poll(() => countNoteStarts(page)).toBeGreaterThan(0);
  await expect(page.locator('#rbs-workspace .is-failed')).toHaveCount(0);
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
}

test('an old project saved as HTML opens with Open a file… and plays with no red blocks', async ({
  page,
}) => {
  await openStudio(page);

  await openFile(page, PAGE_FILE);

  await expectPlaysWithoutRedBlocks(page);
});

test("an old block this app doesn't have is named in the open report, in the importer's words", async ({
  page,
}) => {
  await openStudio(page);

  await openFile(page, {
    name: 'grid.tb',
    mimeType: 'application/json',
    buffer: Buffer.from(UNMAPPED_PROJECT),
  });

  const report = page.getByRole('alertdialog', { name: 'What we changed when opening' });
  await expect(report).toContainText("uses 1 block this app doesn't have");
  await expect(report).toContainText(': displaygrid.');
  await expect(report).not.toContainText('old-app');
});
