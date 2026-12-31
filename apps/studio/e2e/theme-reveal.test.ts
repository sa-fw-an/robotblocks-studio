import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp } from './app-page';

async function openLookSettings(page: Page): Promise<void> {
  await openApp(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  const settings = page.getByRole('dialog', { name: 'Settings' });
  await settings.getByText('Look and size', { exact: true }).click();
  await expect(settings.getByRole('radio', { name: 'Dark', exact: true })).toBeAttached();
}

test('the theme reveal is the only motion, and the new theme stays hidden until its circle grows', async ({
  page,
}) => {
  await openLookSettings(page);

  const sample = await page.evaluate(async () => {
    [...document.querySelectorAll('label')].find((label) => label.textContent === 'Dark')?.click();
    const isReveal = ({ effect }: Animation) =>
      effect instanceof KeyframeEffect && effect.pseudoElement !== null;
    let reveal: Animation[] = [];
    while (reveal.length === 0) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      reveal = document.getAnimations().filter(isReveal);
    }
    const transitions = document
      .getAnimations()
      .filter((animation) => animation instanceof CSSTransition);
    const names = reveal.map((animation) =>
      animation instanceof CSSAnimation ? animation.animationName : 'other',
    );
    for (const animation of reveal) animation.cancel();
    const newTheme = getComputedStyle(document.documentElement, '::view-transition-new(root)');
    return { names, transitions: transitions.length, clip: newTheme.clipPath };
  });

  expect(sample.names).toEqual(['rbs-reveal-grow']);
  expect(sample.transitions).toBe(0);
  expect(sample.clip).toMatch(/^circle\(0px at /);
});
