import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { openFile } from './open-project-page';
import { workspaceBlocks } from './workspace-page';
import { readRecording, recordSoundAndDrawing } from './stage-page';

// A page the old app saved as HTML: drums and a melody of do and sol, in a forever loop.
const BEAT_PAGE = readFileSync(
  new URL('../../../plugins/import-old-project/tests/files/beat-factor-fun.html', import.meta.url),
);

test('an old project saved as HTML opens with Open a file… and plays with no red blocks', async ({
  page,
}) => {
  await recordSoundAndDrawing(page);
  await openApp(page);
  // The Studio preset has the old-project importer on, with the music, drums and logic it opens into.
  await pickPreset(page, 'Studio');
  await openFile(page, { name: 'beat-factor-fun.html', mimeType: 'text/html', buffer: BEAT_PAGE });
  await expect(workspaceBlocks(page)).not.toHaveCount(0);

  await page.getByRole('button', { name: 'Play', exact: true }).click();

  // Its melody plays the default synth, whose notes start oscillators the page can count.
  await expect.poll(async () => (await readRecording(page)).noteStarts.length).toBeGreaterThan(0);
  await expect(page.locator('#rbs-workspace .is-failed')).toHaveCount(0);
});
