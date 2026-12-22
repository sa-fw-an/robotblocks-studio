import { expect, test } from '@playwright/test';
import type { Locator } from '@playwright/test';
import { workspace, workspaceBlocks } from './workspace-page';
import { PHONES } from './phone-page';
import { openFromBlock, openPhraseAndRhythm } from './phrase-and-rhythm-page';
import { openTool, dropdownArrow } from './tool-page';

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

async function middleOf(tool: Locator, name: string): Promise<{ x: number; y: number }> {
  const box = await tool.getByRole('button', { name }).boundingBox();
  if (box === null) throw new Error(`${name} is not on the page`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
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
  await page.getByRole('alertdialog').getByRole('button', { name: 'Close' }).click();
  tool = await openFromBlock(page, 'p1', 'Phrase maker');
  await expect(tool.getByRole('rowheader')).toHaveText(['do 5', 'mi 4', 'sol 4']);

  await tool.press('Control+z');
  await expect(workspaceBlocks(page)).toHaveCount(blocksBefore);
});

test('an undo in the workspace takes a new row out of the open grid, and its marks stay', async ({
  page,
}) => {
  await openPhraseAndRhythm(page);
  const tool = await openFromBlock(page, 'p1', 'Phrase maker');
  await tool.getByRole('button', { name: 'mi 4, note 2' }).click();
  await tool.getByRole('button', { name: 'Pitch', exact: true }).click();
  await expect(tool.getByRole('rowheader')).toHaveText(['do 5', 'mi 4', 'sol 4']);

  await workspace(page).focus();
  await page.keyboard.press('ControlOrMeta+z');

  await expect(tool.getByRole('rowheader')).toHaveText(['do 5', 'mi 4']);
  await expect(tool.getByRole('button', { name: 'mi 4, note 2' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('with only the keyboard, the arrow keys move around the grid and Space marks a note', async ({
  page,
}) => {
  const tool = await openTool(page, 'Phrase maker');
  await tool.getByRole('button', { name: 'ti 4, note 1' }).focus();

  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');

  const marked = tool.getByRole('button', { name: 'la 4, note 2' });
  await expect(marked).toBeFocused();
  await expect(marked).toHaveAttribute('aria-pressed', 'true');
});

test('a picked drum row takes the same accent as a picked pitch row, so its name stays readable', async ({
  page,
}) => {
  // Without motion the colours are final at once, not part way through a fade.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const tool = await openTool(page, 'Phrase maker');
  const look = (name: string) =>
    tool.getByRole('button', { name, exact: true }).evaluate((button) => {
      const style = getComputedStyle(button);
      return [style.backgroundColor, style.color];
    });

  await tool.getByRole('button', { name: 'sol 4', exact: true }).click();
  const pickedPitch = await look('sol 4');
  await tool.getByRole('button', { name: 'snare', exact: true }).click();

  expect(await look('snare')).toEqual(pickedPitch);
});

test('with Lyrics on, the words stay in view under the notes while the grid scrolls', async ({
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
});

test("a picked row's dropdowns show the arrow every tool window shares", async ({ page }) => {
  const tool = await openTool(page, 'Phrase maker');
  await tool.getByRole('button', { name: 'sol 4', exact: true }).click();

  await expect(dropdownArrow(tool)).toBeVisible();
});

test('with Lyrics on, the lyrics and note values are a band below the grid, so no row hides half under them', async ({
  page,
}) => {
  const tool = await openTool(page, 'Phrase maker');
  await showLyrics(tool);

  const gridArea = tool.getByRole('grid').locator('..');
  const footer = tool
    .getByRole('textbox', { name: 'Lyrics, note 1' })
    .locator('xpath=ancestor::div[1]');
  // The grid trims itself to whole rows a moment after Lyrics turns on, so both edges are read again until it settles.
  await expect
    .poll(async () => {
      const gridBottom = await gridArea.evaluate((area) => area.getBoundingClientRect().bottom);
      const bandTop = await footer.evaluate((area) => area.getBoundingClientRect().top);
      return gridBottom <= bandTop;
    })
    .toBe(true);
  await expect(footer).toHaveCSS('border-top-width', '1px');
});

test('at rest the grid shows only whole rows, none cut in half at its bottom edge', async ({
  page,
}) => {
  const tool = await openTool(page, 'Phrase maker');
  await showLyrics(tool);

  const grid = tool.getByRole('grid');
  await expect
    .poll(() =>
      grid.evaluate((table) => {
        const bottom = table.parentElement?.getBoundingClientRect().bottom ?? 0;
        const rows = [...table.querySelectorAll('tr')].map((row) => row.getBoundingClientRect());
        return rows.filter((row) => row.top < bottom && row.bottom > bottom).length;
      }),
    )
    .toBe(0);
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

test("a long word stays inside its note's column and ends in an ellipsis", async ({ page }) => {
  const tool = await openTool(page, 'Phrase maker');
  await showLyrics(tool);
  const words = tool.getByRole('textbox', { name: 'Lyrics, note 1' });
  await words.fill('supercalifragilistic');
  await words.blur();

  const fit = await words.evaluate((box) => {
    const column = box.closest('td')?.getBoundingClientRect();
    const own = box.getBoundingClientRect();
    const isInside = column !== undefined && own.left >= column.left && own.right <= column.right;
    return { isInside, overflow: getComputedStyle(box).textOverflow };
  });
  expect(fit).toEqual({ isInside: true, overflow: 'ellipsis' });
});

for (const phone of PHONES) {
  test(`on an ${phone.name} phone the Phrase maker is a sheet whose grid scrolls and saves`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: phone.width, height: phone.height });
    const tool = await openTool(page, 'Phrase maker');
    const box = await tool.boundingBox();
    expect(box?.width).toBe(phone.width);

    await tool.getByRole('button', { name: 'ti 4, note 7' }).scrollIntoViewIfNeeded();
    await tool.getByRole('button', { name: 'ti 4, note 7' }).click();
    await tool.getByRole('button', { name: 'Save as action' }).click();

    await expect(tool.getByRole('button', { name: 'ti 4, note 7' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(
      page.getByRole('status').filter({ hasText: 'Made the phrase action. Undo takes it back.' }),
    ).toHaveCount(1);
  });
}

test('a drag paints the cells it crosses, and dragging a note’s end makes the note longer', async ({
  page,
}) => {
  const tool = await openTool(page, 'Phrase maker');
  const first = await middleOf(tool, 'sol 4, note 1');
  const last = await middleOf(tool, 'sol 4, note 3');

  await page.mouse.move(first.x, first.y);
  await page.mouse.down();
  await page.mouse.move(last.x, last.y);
  await page.mouse.up();
  for (const note of [1, 2, 3]) {
    const cell = tool.getByRole('button', { name: `sol 4, note ${note}` });
    await expect(cell).toHaveAttribute('aria-pressed', 'true');
  }

  const value = await tool.getByRole('button', { name: 'Note 1, 1/4' }).boundingBox();
  if (value === null) throw new Error('The note value is not on the page');
  const end = { x: value.x + value.width - 3, y: value.y + value.height / 2 };
  await page.mouse.move(end.x, end.y);
  await page.mouse.down();
  await page.mouse.move(end.x + value.width, end.y);
  await page.mouse.up();
  await expect(tool.getByRole('button', { name: 'Note 1, 1/4' })).toHaveCount(0);
});

test('on a phone each note length sits under its own column, also after the grid scrolls sideways', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const tool = await openTool(page, 'Phrase maker');

  for (const scrolled of [0, 60]) {
    await tool.locator('.phrase-maker-scroll').evaluate((grid, left) => {
      grid.scrollLeft = left;
    }, scrolled);
    const cell = await middleOf(tool, 'ti 4, note 3');
    await expect.poll(async () => (await middleOf(tool, 'Note 3, 1/4')).x).toBeCloseTo(cell.x, 0);
  }
});
