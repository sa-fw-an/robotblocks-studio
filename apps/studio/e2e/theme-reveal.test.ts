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

test('the theme reveal is the only motion: no CSS transitions run during it', async ({ page }) => {
  await openLookSettings(page);

  // Two frames after the click is when the reveal takes its picture of the new theme.
  const sample = await page.evaluate(async () => {
    const page = document.documentElement;
    const lightBackground = getComputedStyle(page).getPropertyValue('--ui-bg').trim();
    const labels = [...document.querySelectorAll('label')];
    labels.find((label) => label.textContent === 'Dark')?.click();
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await new Promise((resolve) => requestAnimationFrame(resolve));
    return {
      isSwapped: getComputedStyle(page).getPropertyValue('--ui-bg').trim() !== lightBackground,
      isRevealing: page.classList.contains('rbs-theme-expand'),
      runningTransitions: document
        .getAnimations()
        .filter((animation) => animation instanceof CSSTransition)
        .filter((animation) => animation.playState === 'running').length,
    };
  });

  expect(sample).toEqual({ isSwapped: true, isRevealing: true, runningTransitions: 0 });
});

test('a second theme change mid-reveal keeps its own circle origin', async ({ page }) => {
  await openLookSettings(page);

  const sample = await page.evaluate(async () => {
    const labels = [...document.querySelectorAll('label')];
    const choose = (words: string) => labels.find((label) => label.textContent === words);
    choose('Dark')?.click();
    await new Promise((resolve) => setTimeout(resolve, 200));
    const light = choose('Light');
    light?.click();
    await new Promise((resolve) => requestAnimationFrame(resolve));
    const box = light?.getBoundingClientRect();
    const page = document.documentElement;
    return {
      isShrinking: page.classList.contains('rbs-theme-contract'),
      x: getComputedStyle(page).getPropertyValue('--rbs-reveal-x').trim(),
      lightX: `${(((box?.left ?? 0) + (box?.width ?? 0) / 2) / window.innerWidth) * 100}%`,
    };
  });

  // The chosen label turns bold, so its middle can move by a fraction of a percent.
  expect(sample.isShrinking).toBe(true);
  expect(Math.abs(parseFloat(sample.x) - parseFloat(sample.lightX))).toBeLessThan(0.5);
});

test('with reduced motion the theme changes at once, with no reveal', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openLookSettings(page);
  const readLook = () =>
    page.evaluate(() => ({
      background: getComputedStyle(document.documentElement).getPropertyValue('--ui-bg').trim(),
      isRevealing: document.documentElement.className.includes('rbs-theme'),
    }));
  const light = await readLook();

  const settings = page.getByRole('dialog', { name: 'Settings' });
  await settings.getByRole('radio', { name: 'Dark', exact: true }).check({ force: true });

  const dark = await readLook();
  expect(dark.background).not.toBe(light.background);
  expect(dark.isRevealing).toBe(false);
});

test('only the circle moves, and without its animation the new theme stays hidden', async ({
  page,
}) => {
  await openLookSettings(page);

  const sample = await page.evaluate(async () => {
    [...document.querySelectorAll('label')].find((label) => label.textContent === 'Dark')?.click();
    let reveal: Animation[] = [];
    while (reveal.length === 0) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      reveal = document.getAnimations().filter((animation) => {
        const effect = animation.effect;
        return effect instanceof KeyframeEffect && effect.pseudoElement !== null;
      });
    }
    const names = reveal.map((animation) =>
      animation instanceof CSSAnimation ? animation.animationName : 'other',
    );
    for (const animation of reveal) animation.cancel();
    const newTheme = getComputedStyle(document.documentElement, '::view-transition-new(root)');
    return { names, clip: newTheme.clipPath };
  });

  expect(sample.names).toEqual(['rbs-reveal-grow']);
  expect(sample.clip).toMatch(/^circle\(0px at /);
});
