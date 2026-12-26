import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { choosePalette, paletteRows } from './palette-page';

// Runs in the page: each palette block's words, when they run past the block or under a slot on their row.
// Right to left the blocks are mirrored, so the words run toward the left instead.
function findLabelOverflows(): string[] {
  const isMirrored = document.documentElement.dir === 'rtl';
  const farEdge = (box: DOMRect) => (isMirrored ? -box.left : box.right);
  const nearEdge = (box: DOMRect) => (isMirrored ? -box.right : box.left);
  const overflows: string[] = [];
  for (const block of document.querySelectorAll('.rbs-palette-tree .rbs-block')) {
    const outline = block.querySelector('.rbs-outline')?.getBoundingClientRect();
    const blockEnd = outline === undefined ? 0 : farEdge(outline);
    const valueBoxes = [...block.querySelectorAll('.rbs-value-box')].map((box) =>
      box.getBoundingClientRect(),
    );
    for (const label of block.querySelectorAll('.rbs-block-label')) {
      const words = label.getBoundingClientRect();
      const valueStarts = valueBoxes
        .filter((box) => box.top < words.bottom && box.bottom > words.top)
        .map(nearEdge);
      // Half a pixel for rounding.
      if (farEdge(words) > Math.min(blockEnd, ...valueStarts) + 0.5) {
        overflows.push(label.getAttribute('data-words') ?? '');
      }
    }
  }
  return overflows;
}

/** The presets that draw palette blocks differently: Studio has every block, and Starter draws them large. */
export const LABEL_PRESETS = ['Starter', 'Studio'];

/** Opens every palette in turn and lists the labels that don't fit, each with its palette's name. */
export async function listPaletteOverflows(page: Page): Promise<string[]> {
  const overflows: string[] = [];
  await expect(paletteRows(page).first()).toBeVisible();
  for (const row of await paletteRows(page).all()) {
    const palette = (await row.innerText()).trim();
    await choosePalette(page, palette);
    const labels = await page.evaluate(findLabelOverflows);
    overflows.push(...labels.map((label) => `${palette}: ${label}`));
  }
  return overflows;
}
