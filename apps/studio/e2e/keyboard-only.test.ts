import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { choosePaletteWithKeys, openApp, workspace } from './app-page';
import {
  countDrawnPixels,
  readRecording,
  recordSoundAndDrawing,
  waitForRunToEnd,
} from './stage-page';

// More presses than a palette has blocks or a project has drop spots.
const MAX_PRESSES = 40;
const RUN_TIMEOUT_MS = 10_000;

function politeWords(page: Page): Promise<string> {
  return page.getByRole('status').first().innerText();
}

// F6 and Tab to the palette, then the arrow keys to the block, as a keyboard user would.
async function focusPaletteBlock(page: Page, palette: string, block: string): Promise<void> {
  await choosePaletteWithKeys(page, palette);
  for (let presses = 0; presses < MAX_PRESSES; presses++) {
    const focusedText = await page.locator(':focus').innerText();
    if (focusedText.startsWith(block)) return;
    await page.keyboard.press('ArrowDown');
  }
  throw new Error(`The ${palette} palette has no block named ${block}`);
}

// Presses a key in move mode and waits for the spot it says. Every announcement differs, even a repeat.
async function stepSpot(page: Page, key: string): Promise<string> {
  const before = await politeWords(page);
  await page.keyboard.press(key);
  await expect.poll(() => politeWords(page)).not.toBe(before);
  return politeWords(page);
}

// In move mode, steps down, then up, through the spots until the screen reader says the one wanted, then drops.
async function dropAt(page: Page, spot: string): Promise<void> {
  let words = await politeWords(page);
  for (const key of ['ArrowDown', 'ArrowUp']) {
    for (let presses = 0; presses < MAX_PRESSES && !words.includes(spot); presses++) {
      words = await stepSpot(page, key);
    }
  }
  if (!words.includes(spot)) throw new Error(`No spot was read as "${spot}"`);
  await page.keyboard.press('Enter');
}

async function addBlock(page: Page, where: { palette: string; block: string; spot: string }) {
  await focusPaletteBlock(page, where.palette, where.block);
  await page.keyboard.press('Enter');
  await expect.poll(() => politeWords(page)).toContain(`Moving ${where.block}`);
  await dropAt(page, where.spot);
}

test('A whole program can be built, edited, run and deleted with the keyboard only: music and turtle', async ({
  page,
}) => {
  await recordSoundAndDrawing(page);
  await openApp(page);
  await addBlock(page, { palette: 'Action', block: 'start', spot: 'new stack here' });
  await addBlock(page, { palette: 'Rhythm', block: 'note', spot: 'inside start' });
  await addBlock(page, { palette: 'Pitch', block: 'pitch', spot: 'inside note 1/4' });
  await addBlock(page, {
    palette: 'Graphics',
    block: 'forward',
    spot: 'after note 1/4, inside start',
  });
  await expect(workspace(page).getByRole('treeitem')).toHaveCount(4);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type('200');
  await page.keyboard.press('Enter');
  await expect(workspace(page).getByRole('button', { name: 'steps: 200' })).toBeFocused();

  await page.keyboard.press('Home');
  await expect(page.locator(':focus')).toHaveAccessibleName(/^start .*, start,/);
  await page.keyboard.press('r');

  await waitForRunToEnd(page, RUN_TIMEOUT_MS);
  expect((await readRecording(page)).noteStarts.length).toBeGreaterThan(0);
  expect(await countDrawnPixels(page)).toBeGreaterThan(0);
  // Delete takes the block with its mouths, so the whole program goes (08 §8).
  await page.keyboard.press('Delete');
  await expect(workspace(page).getByRole('treeitem')).toHaveCount(0);
});
