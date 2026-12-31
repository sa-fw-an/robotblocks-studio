import { expect, test } from '@playwright/test';
import type { Locator } from '@playwright/test';
import { workspaceBlocks } from './workspace-page';
import { openFromBlock, openPhraseAndRhythm } from './phrase-and-rhythm-page';
import { boxOf, middleOf } from './pointer-page';
import { openTool } from './tool-page';

// One action, seven notes, three pitches and four rests.
const SAVED_BLOCKS = 15;

async function markMelody(tool: Locator): Promise<void> {
  for (const [row, note] of [
    ['sol 4', 1],
    ['mi 4', 2],
    ['re 4', 3],
  ] as const) {
    await tool.getByRole('button', { name: `${row}, note ${note}` }).click();
  }
}

// Lyrics is a less used action, so it is in the tool's more menu.
async function showLyrics(tool: Locator): Promise<void> {
  await tool.getByRole('button', { name: 'More actions' }).click();
  await tool.getByRole('menuitem', { name: 'Show lyrics' }).click();
}

test('build a melody in Phrase maker, save it, undo it, redo it, and play it', async ({ page }) => {
  const tool = await openTool(page, 'Phrase maker');
  const blocksBefore = await workspaceBlocks(page).count();

  await markMelody(tool);
  await tool.getByRole('button', { name: 'Save as action' }).click();
  await expect(workspaceBlocks(page)).toHaveCount(blocksBefore + SAVED_BLOCKS);

  await tool.press('Control+z');
  await expect(workspaceBlocks(page)).toHaveCount(blocksBefore);
  await tool.press('Control+Shift+z');
  await expect(workspaceBlocks(page)).toHaveCount(blocksBefore + SAVED_BLOCKS);

  await tool.getByRole('button', { name: 'Play' }).click();
  await expect(tool.getByRole('button', { name: 'Stop' })).toBeVisible();
  await expect(tool.locator('td[data-playing]').first()).toBeVisible();
  await tool.getByRole('button', { name: 'Stop' }).click();
  await expect(tool.getByRole('button', { name: 'Play' })).toBeVisible();
});

test('opened from its block, a new row is written into the block, shown again on reopening, and undone in one step', async ({
  page,
}) => {
  await openPhraseAndRhythm(page);
  let tool = await openFromBlock(page, 'p1', 'Phrase maker');
  const blocksBefore = await workspaceBlocks(page).count();

  await tool.getByRole('button', { name: 'Pitch', exact: true }).click();
  await expect(workspaceBlocks(page)).toHaveCount(blocksBefore + 1);
  await tool.getByRole('button', { name: 'Close', exact: true }).click();
  tool = await openFromBlock(page, 'p1', 'Phrase maker');
  await expect(tool.getByRole('rowheader')).toHaveText(['do 5', 'mi 4', 'sol 4']);

  await tool.press('Control+z');
  await expect(workspaceBlocks(page)).toHaveCount(blocksBefore);
});

test('with Lyrics on, the words stay in view below the grid, which shows only whole rows', async ({
  page,
}) => {
  const tool = await openTool(page, 'Phrase maker');
  await showLyrics(tool);
  await tool.getByRole('button', { name: 'ti 4, note 1' }).scrollIntoViewIfNeeded();
  const words = tool.getByRole('textbox', { name: 'Lyrics, note 1' });
  const isOnTop = await words.evaluate((box) => {
    const { left, top, width, height } = box.getBoundingClientRect();
    return document.elementFromPoint(left + width / 2, top + height / 2) === box;
  });
  expect(isOnTop).toBe(true);
  // The grid trims itself to whole rows a moment after Lyrics turns on, so it is read until it settles.
  const cutRows = () =>
    tool.getByRole('grid').evaluate((table) => {
      const bottom = table.parentElement?.getBoundingClientRect().bottom ?? 0;
      const rows = [...table.querySelectorAll('tr')].map((row) => row.getBoundingClientRect());
      return rows.filter((row) => row.top < bottom && row.bottom > bottom).length;
    });
  await expect.poll(cutRows).toBe(0);
});

test('the word boxes line up with their notes, also when the grid scrolls sideways', async ({
  page,
}) => {
  await page.setViewportSize({ width: 700, height: 600 });
  const tool = await openTool(page, 'Phrase maker');
  await showLyrics(tool);
  await tool
    .getByRole('grid')
    .locator('..')
    .evaluate((area) => {
      area.scrollBy(120, 0);
    });

  const leftOf = (element: Locator) =>
    element.evaluate((box) => Math.round(box.getBoundingClientRect().left));
  const cell = tool.getByRole('button', { name: 'ti 4, note 5' });
  const words = tool.getByRole('textbox', { name: 'Lyrics, note 5' });
  await expect.poll(() => leftOf(words)).toBe(await leftOf(cell));
});

test('on a phone the Phrase maker is a sheet whose grid scrolls over its note lengths, and saves', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const tool = await openTool(page, 'Phrase maker');
  expect((await boxOf(tool)).width).toBe(360);
  for (const scrolled of [0, 60]) {
    await tool.locator('.phrase-maker-scroll').evaluate((grid, left) => {
      grid.scrollLeft = left;
    }, scrolled);
    const cell = await middleOf(tool.getByRole('button', { name: 'ti 4, note 3' }));
    const length = tool.getByRole('button', { name: 'Note 3, 1/4' });
    await expect.poll(async () => (await middleOf(length)).x).toBeCloseTo(cell.x, 0);
  }
  await tool.getByRole('button', { name: 'ti 4, note 7' }).click();
  await tool.getByRole('button', { name: 'Save as action' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Made the phrase action. Undo takes it back.' }),
  ).toHaveCount(1);
});

test('a drag paints the cells it crosses, and dragging a note’s end makes the note longer', async ({
  page,
}) => {
  const tool = await openTool(page, 'Phrase maker');
  const first = await middleOf(tool.getByRole('button', { name: 'sol 4, note 1' }));
  const last = await middleOf(tool.getByRole('button', { name: 'sol 4, note 3' }));

  await page.mouse.move(first.x, first.y);
  await page.mouse.down();
  await page.mouse.move(last.x, last.y);
  await page.mouse.up();
  for (const note of [1, 2, 3]) {
    const cell = tool.getByRole('button', { name: `sol 4, note ${note}` });
    await expect(cell).toHaveAttribute('aria-pressed', 'true');
  }

  const value = await boxOf(tool.getByRole('button', { name: 'Note 1, 1/4' }));
  const end = { x: value.x + value.width - 3, y: value.y + value.height / 2 };
  await page.mouse.move(end.x, end.y);
  await page.mouse.down();
  await page.mouse.move(end.x + value.width, end.y);
  await page.mouse.up();
  await expect(tool.getByRole('button', { name: 'Note 1, 1/4' })).toHaveCount(0);
});
