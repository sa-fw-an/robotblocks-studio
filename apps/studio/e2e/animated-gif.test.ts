import { createHash } from 'node:crypto';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { writeSaveFile } from '@rbs/program';
import { RED_THEN_BLUE } from '../../../plugins/stage/tests/gif-world';
import { openApp, pickPreset } from './app-page';
import { openFile } from './open-project-page';

// Long enough to see the GIF change twice, then to hold it while paused.
const WAIT_SECONDS = 30;
// Often enough to see each frame of the GIF, which a look once a second can miss.
const LOOKS = { timeout: 5_000, intervals: [50] };
const PAUSED_LOOK_MS = 1_500;

// A save file holding the red-then-blue GIF, and one Start block that shows it big at home, then waits.
function makeSaveFile(): Buffer {
  const hash = createHash('sha256').update(RED_THEN_BLUE).digest('hex');
  const asset = {
    id: `a${hash.slice(0, 12)}`,
    name: 'red-then-blue.gif',
    type: 'image/gif',
    size: RED_THEN_BLUE.length,
    hash,
    file: `assets/${hash}.gif`,
  };
  const project = {
    format: 1,
    id: 'p_animated_gif',
    title: 'Animated GIF',
    created: '2026-11-03T00:00:00Z',
    modified: '2026-11-03T00:00:00Z',
    app: '0.7.0',
    plugins: [],
    settings: {},
    pluginData: {},
    assets: [asset],
    stacks: [{ top: 's1', x: 20, y: 20 }],
    blocks: {
      s1: { name: 'logic.start', inside: { do: 'a1' } },
      a1: { name: 'media.show', slots: { size: 600, what: { block: 'v1' } }, next: 'a2' },
      v1: { name: 'media.image', slots: { file: { asset: asset.id } } },
      a2: { name: 'logic.wait', slots: { seconds: WAIT_SECONDS } },
    },
  };
  const assetFiles = new Map([[asset.file, RED_THEN_BLUE]]);
  return Buffer.from(writeSaveFile({ projectText: JSON.stringify(project), assetFiles }));
}

// The sprite canvas's colour a little right of the middle, inside the shown picture, as 'red', 'blue' or 'other'.
function readSpriteColor(page: Page): Promise<string> {
  const spriteCanvas = page
    .getByRole('img', { name: 'The stage picture' })
    .locator('canvas')
    .last();
  return spriteCanvas.evaluate((canvas: HTMLCanvasElement) => {
    const x = Math.round(canvas.width * 0.6);
    const y = Math.round(canvas.height / 2);
    const [red = 0, , blue = 0] = canvas.getContext('2d')?.getImageData(x, y, 1, 1).data ?? [];
    if (red > 200 && blue < 50) return 'red';
    if (blue > 200 && red < 50) return 'blue';
    return 'other';
  });
}

test('an animated GIF shown on the stage changes frame as the run plays, and holds while paused', async ({
  page,
}) => {
  await openApp(page);
  await pickPreset(page, 'Studio');
  await openFile(page, {
    name: 'animated.rbs',
    mimeType: 'application/zip',
    buffer: makeSaveFile(),
  });

  await page.getByRole('button', { name: 'Play' }).click();
  await expect.poll(() => readSpriteColor(page), LOOKS).toBe('red');
  await expect.poll(() => readSpriteColor(page), LOOKS).toBe('blue');

  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(page.getByRole('contentinfo', { name: 'Status' })).toContainText('Paused');
  const pausedColor = await readSpriteColor(page);
  await page.waitForTimeout(PAUSED_LOOK_MS);

  expect(await readSpriteColor(page)).toBe(pausedColor);
});
