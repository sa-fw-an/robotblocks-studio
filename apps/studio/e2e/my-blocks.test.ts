import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import {
  bodyOf,
  chooseProjectAction,
  choosePalette,
  inWorkspace,
  middleOf,
  mouseDrag,
  openApp,
  paletteBlock,
  paletteTree,
  workspaceBlocks,
} from './app-page';

// Drags "repeat 4" from the Flow palette into the workspace, so there is a stack to save.
async function addRepeat(page: Page): Promise<void> {
  await choosePalette(page, 'Flow');
  await mouseDrag(
    page,
    await middleOf(paletteBlock(page, 'repeat 4')),
    await inWorkspace(page, { x: 200, y: 150 }),
  );
  await expect(workspaceBlocks(page)).toHaveCount(1);
}

async function saveAsMyBlock(page: Page, name: string): Promise<void> {
  const repeat = workspaceBlocks(page).first();
  const at = await bodyOf(repeat);
  await page.mouse.click(at.x, at.y, { button: 'right' });
  await page.getByRole('menuitem', { name: 'Save to My Blocks' }).click();
  const form = page.getByRole('dialog', { name: 'Save to My Blocks' });
  await form.getByLabel('Name').fill(name);
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(form).toHaveCount(0);
}

test('a stack saved to My Blocks shows in the palette of a new project and drags out as plain copies (08 §9)', async ({
  page,
}) => {
  await openApp(page);
  await addRepeat(page);
  await saveAsMyBlock(page, 'Four times');

  await chooseProjectAction(page, 'New project');
  await expect(workspaceBlocks(page)).toHaveCount(0);
  await paletteTree(page).getByRole('treeitem', { name: 'My Blocks' }).click();
  const myBlock = paletteTree(page).getByRole('treeitem', { name: 'Four times' });
  await mouseDrag(page, await middleOf(myBlock), await inWorkspace(page, { x: 240, y: 200 }));

  await expect(workspaceBlocks(page)).toHaveCount(1);
  await expect(workspaceBlocks(page).first()).toHaveAccessibleName(/^repeat 4/);
});

// Each letter's left edge on the page, in the order the letters are written.
function letterLefts(element: Locator): Promise<number[]> {
  return element.evaluate((node) => {
    const text = node.firstChild;
    if (text === null) return [];
    const range = document.createRange();
    return Array.from({ length: text.textContent?.length ?? 0 }, (_unused, index) => {
      range.setStart(text, index);
      range.setEnd(text, index + 1);
      return range.getBoundingClientRect().left;
    });
  });
}

test('right to left, a My Block shows its name readable above its blocks (08 §4.3, §9)', async ({
  page,
}) => {
  await openApp(page);
  await addRepeat(page);
  await saveAsMyBlock(page, 'Four times');

  await page.getByRole('button', { name: 'Settings' }).click();
  const settings = page.getByRole('dialog', { name: 'Settings' });
  await settings.getByRole('button', { name: 'General' }).click();
  await settings.getByRole('combobox', { name: 'Language' }).selectOption('ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.keyboard.press('Escape');
  await paletteTree(page).getByRole('treeitem', { name: 'كتلي' }).click();

  const lefts = await letterLefts(page.locator('.rbs-my-block-name').first());
  expect(lefts.every((left, index) => index === 0 || left > (lefts[index - 1] ?? 0))).toBe(true);
});
