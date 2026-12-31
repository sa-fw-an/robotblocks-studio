import { expect, test } from '@playwright/test';
import type { CDPSession, Locator, Page } from '@playwright/test';
import { openApp } from './app-page';
import { inWorkspace, workspaceBlocks } from './workspace-page';
import { choosePalette, choosePaletteWithKeys, paletteBlocks } from './palette-page';
import { bodyOf, middleOf, mouseDrag, touchDrag } from './pointer-page';
import { pickNewValue, typedValueFor } from './picker-page';
import type { Point } from './pointer-page';

// Between them, every shape of block: mouths, statements and values, with typed and picked slots.
const PALETTES = ['Flow', 'Boxes', 'Boolean'];
// Each test walks three whole palettes, so it takes longer than a usual test.
const EVERY_BLOCK_TIMEOUT_MS = 240_000;
const LONG_PRESS_MS = 650;
// Small enough that the widest block, broadcast and wait, stays left of the stage window at 1280 px.
const MOVE_BY = { x: 60, y: 120 };

/** One way of using the app: how it drags, taps and long-presses. */
type Hand = {
  drag(from: Point, to: Point): Promise<void>;
  tap(target: Locator): Promise<void>;
  openMenu(block: Locator): Promise<void>;
};

function mouseHand(page: Page): Hand {
  return {
    drag: (from, to) => mouseDrag(page, from, to),
    tap: (target) => target.click(),
    openMenu: async (block) => {
      const at = await bodyOf(block);
      await page.mouse.click(at.x, at.y, { button: 'right' });
    },
  };
}

// Playwright's touchscreen only taps, so drags and long presses send raw touches.
function touchHand(page: Page, touches: CDPSession): Hand {
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: Point[]) =>
    touches.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  return {
    drag: (from, to) => touchDrag(touches, from, to),
    tap: async (target) => {
      const at = await middleOf(target);
      await page.touchscreen.tap(at.x, at.y);
    },
    openMenu: async (block) => {
      await touch('touchStart', [await bodyOf(block)]);
      await page.waitForTimeout(LONG_PRESS_MS);
      await touch('touchEnd', []);
    },
  };
}

// A block's typed values, not its warning badge.
function valueBoxes(block: Locator): Locator {
  return block.locator('button[data-slot]');
}

// A row adds the blocks it draws: one block, or a template's whole stack, like switch with a case and a default.
function countDrawnBlocks(paletteBlock: Locator): Promise<number> {
  return paletteBlock.locator('.rbs-block').count();
}

async function addMoveEditDelete(page: Page, hand: Hand, paletteBlock: Locator): Promise<void> {
  const drawn = await countDrawnBlocks(paletteBlock);
  await hand.drag(await middleOf(paletteBlock), await inWorkspace(page, { x: 200, y: 160 }));
  await expect(workspaceBlocks(page)).toHaveCount(drawn);
  const block = workspaceBlocks(page).first();

  const before = await bodyOf(block);
  await hand.drag(before, { x: before.x + MOVE_BY.x, y: before.y + MOVE_BY.y });
  await expect.poll(async () => (await bodyOf(block)).x).toBeCloseTo(before.x + MOVE_BY.x, -1);

  const slot = valueBoxes(block).first();
  if ((await slot.count()) > 0) {
    const name = await slot.getAttribute('aria-label');
    await hand.tap(slot);
    await pickNewValue(page, (target) => hand.tap(target));
    await expect(valueBoxes(block).first()).not.toHaveAttribute('aria-label', name ?? '');
  }

  await hand.openMenu(block);
  await hand.tap(page.getByRole('menuitem', { name: 'Delete' }));
  await expect(workspaceBlocks(page)).toHaveCount(0);
}

async function forEveryBlock(page: Page, act: (block: Locator) => Promise<void>) {
  for (const palette of PALETTES) {
    await choosePalette(page, palette);
    const count = await paletteBlocks(page).count();
    for (let index = 0; index < count; index++) await act(paletteBlocks(page).nth(index));
  }
}

test.describe('mouse', () => {
  test('every Flow, Boxes and Boolean block can be added, moved, edited and deleted by mouse', async ({
    page,
  }) => {
    test.setTimeout(EVERY_BLOCK_TIMEOUT_MS);
    await openApp(page);
    await forEveryBlock(page, (block) => addMoveEditDelete(page, mouseHand(page), block));
  });
});

test.describe('touch', () => {
  test.use({ hasTouch: true });

  test('every Flow, Boxes and Boolean block can be added, moved, edited and deleted by touch', async ({
    page,
  }) => {
    test.setTimeout(EVERY_BLOCK_TIMEOUT_MS);
    await openApp(page);
    const hand = touchHand(page, await page.context().newCDPSession(page));
    await forEveryBlock(page, (block) => addMoveEditDelete(page, hand, block));
  });
});

// Enter on a slot opens its picker with focus inside: type into its box, or step to the other choice.
async function editWithKeys(page: Page): Promise<void> {
  const picker = page.getByRole('dialog');
  await expect(picker).toBeVisible();
  const box = picker.getByRole('textbox');
  if ((await box.count()) > 0) {
    await box.focus();
    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.type(typedValueFor((await box.getAttribute('aria-label')) ?? ''));
  } else {
    await page.keyboard.press('ArrowDown');
  }
  await page.keyboard.press('Enter');
  await expect(picker).toHaveCount(0);
}

// Starts with the palette block focused: Enter picks it up, Enter drops it.
async function keyboardOnly(page: Page, paletteBlock: Locator): Promise<void> {
  const drawn = await countDrawnBlocks(paletteBlock);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(workspaceBlocks(page)).toHaveCount(drawn);
  const block = workspaceBlocks(page).first();
  await expect(block).toBeFocused();

  const before = await bodyOf(block);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await bodyOf(block)).x).not.toBe(before.x);

  if ((await valueBoxes(block).count()) > 0) {
    await page.keyboard.press('ArrowRight');
    const name = await valueBoxes(block).first().getAttribute('aria-label');
    await page.keyboard.press('Enter');
    await editWithKeys(page);
    await expect(valueBoxes(block).first()).not.toHaveAttribute('aria-label', name ?? '');
    await page.keyboard.press('ArrowLeft');
  }

  await page.keyboard.press('Delete');
  await expect(workspaceBlocks(page)).toHaveCount(0);
}

// P goes back to the palette block used last; one ArrowDown is the next block.
test('every Flow, Boxes and Boolean block can be added, moved, edited and deleted by keyboard alone', async ({
  page,
}) => {
  test.setTimeout(EVERY_BLOCK_TIMEOUT_MS);
  await openApp(page);
  for (const palette of PALETTES) {
    await choosePaletteWithKeys(page, palette);
    const count = await paletteBlocks(page).count();
    for (let index = 0; index < count; index++) {
      if (index > 0) {
        await page.keyboard.press('p');
        await page.keyboard.press('ArrowDown');
      }
      await expect(paletteBlocks(page).nth(index)).toBeFocused();
      await keyboardOnly(page, paletteBlocks(page).nth(index));
    }
  }
});
