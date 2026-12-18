import type { Locator, Page } from '@playwright/test';

/** What the polite live region says now, as a screen reader would read it. */
export function politeWords(page: Page): Promise<string> {
  return page.getByRole('status').first().innerText();
}

/** A notification on screen, found by its words. The hidden live region reads the same words, so they alone match twice. */
export function notification(page: Page, words: string): Locator {
  return page.locator('.rbs-notification', { hasText: words });
}
