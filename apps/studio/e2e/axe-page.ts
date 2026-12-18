import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { waitForStillPage } from './app-page';

const SERIOUS = ['serious', 'critical'];

/** Lists each serious accessibility failure with the elements it was found on, so a failing test says what to fix. */
export async function seriousFailures(page: Page): Promise<string[]> {
  // A dialog still fading in, or a theme still being revealed, would show half its colours.
  await waitForStillPage(page);
  const results = await new AxeBuilder({ page }).analyze();
  return results.violations
    .filter((violation) => SERIOUS.includes(violation.impact ?? ''))
    .map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.html).join(' | ')}`);
}
