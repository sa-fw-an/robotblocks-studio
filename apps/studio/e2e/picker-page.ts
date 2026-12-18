import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

/** The value a picker is given: a name for name slots, otherwise 7. */
export function typedValueFor(textboxName: string): string {
  return textboxName === 'New name' ? 'total' : '7';
}

/** Picks a new value in the open picker with the mouse or a tap: types into its box, or picks the other choice. */
export async function pickNewValue(page: Page, tap: (target: Locator) => Promise<void>) {
  const picker = page.getByRole('dialog');
  const box = picker.getByRole('textbox');
  if ((await box.count()) > 0) {
    await box.fill(typedValueFor((await box.getAttribute('aria-label')) ?? ''));
    await tap(picker.getByRole('button', { name: 'OK' }));
  } else {
    await tap(picker.getByRole('option', { selected: false }).first());
  }
  await expect(picker).toHaveCount(0);
}
