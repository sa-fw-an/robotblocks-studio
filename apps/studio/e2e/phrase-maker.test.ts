import { expect, test } from '@playwright/test';
import type { Locator } from '@playwright/test';
import { workspaceBlocks } from './app-page';
import { PHONES } from './phone-page';
import { openTool, showsDropdownArrow } from './tool-page';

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

test('build a melody in Phrase Maker, save it, undo it, redo it, and play it (12 §9 demo)', async ({
  page,
}) => {
  const tool = await openTool(page, 'Phrase Maker');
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

test('with only the keyboard, the arrow keys move around the grid and Space marks a note', async ({
  page,
}) => {
  const tool = await openTool(page, 'Phrase Maker');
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
  const tool = await openTool(page, 'Phrase Maker');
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
  const tool = await openTool(page, 'Phrase Maker');
  await tool.getByRole('button', { name: 'Lyrics' }).click();
  await tool.getByRole('button', { name: 'ti 4, note 1' }).scrollIntoViewIfNeeded();

  const words = tool.getByRole('textbox', { name: 'Lyrics, note 1' });
  const isOnTop = await words.evaluate((box) => {
    const { left, top, width, height } = box.getBoundingClientRect();
    return document.elementFromPoint(left + width / 2, top + height / 2) === box;
  });
  expect(isOnTop).toBe(true);
});

test("a picked row's dropdowns show the arrow every tool window shares", async ({ page }) => {
  const tool = await openTool(page, 'Phrase Maker');
  await tool.getByRole('button', { name: 'sol 4', exact: true }).click();

  expect(await showsDropdownArrow(tool.getByRole('combobox').first())).toBe(true);
});

for (const phone of PHONES) {
  test(`on an ${phone.name} phone the Phrase Maker is a sheet whose grid scrolls and saves`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: phone.width, height: phone.height });
    const tool = await openTool(page, 'Phrase Maker');
    const box = await tool.boundingBox();
    expect(box?.width).toBe(phone.width);

    await tool.getByRole('button', { name: 'ti 4, note 7' }).scrollIntoViewIfNeeded();
    await tool.getByRole('button', { name: 'ti 4, note 7' }).click();
    await tool.getByRole('button', { name: 'Save as action' }).click();

    await expect(tool.getByRole('button', { name: 'ti 4, note 7' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByRole('status').filter({ hasText: 'Saved as an action.' })).toHaveCount(
      1,
    );
  });
}
