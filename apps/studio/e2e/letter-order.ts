import type { Locator } from '@playwright/test';

/** Whether an element's letters sit left to right on the page, in the order they are written. */
export async function readsLeftToRight(element: Locator): Promise<boolean> {
  const lefts = await element.evaluate((node) => {
    const text = node.firstChild;
    if (text === null) return [];
    const range = document.createRange();
    return Array.from({ length: text.textContent?.length ?? 0 }, (_unused, index) => {
      range.setStart(text, index);
      range.setEnd(text, index + 1);
      return range.getBoundingClientRect().left;
    });
  });
  return lefts.every((left, index) => index === 0 || left > (lefts[index - 1] ?? 0));
}
