import { expect, test } from '@playwright/test';
import { openApp } from './app-page';

const CALM_KEYFRAMES = /bounce|pop|jump|wiggle|pulse|shake|spring/i;

test('no style makes a control jump: no pressed-state moves and no bouncy keyframes', async ({
  page,
}) => {
  await openApp(page);

  const jumpy = await page.evaluate((calmPattern) => {
    const found: string[] = [];
    const visit = (rules: CSSRuleList) => {
      for (const rule of rules) {
        if (rule instanceof CSSStyleRule && rule.selectorText.includes(':active')) {
          if (rule.style.transform !== '' || rule.style.scale !== '') found.push(rule.selectorText);
        }
        if (rule instanceof CSSKeyframesRule && new RegExp(calmPattern).test(rule.name)) {
          found.push(rule.name);
        }
        if (rule instanceof CSSGroupingRule) visit(rule.cssRules);
      }
    };
    for (const sheet of document.styleSheets) visit(sheet.cssRules);
    return found;
  }, CALM_KEYFRAMES.source);

  expect(jumpy).toEqual([]);
});

test('hovering a button fades only its colours', async ({ page }) => {
  await openApp(page);

  const play = page.getByRole('button', { name: 'Play' });
  const moving = await play.evaluate((button) => getComputedStyle(button).transitionProperty);

  expect(moving).toBe('background-color, border-color, color, fill');
});

test('choosing a theme or a speed never shifts the choices beside it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openApp(page);
  const slow = page.getByRole('button', { name: 'Slow', exact: true });
  const slowBefore = await slow.boundingBox();
  await slow.click();
  const slowAfter = await slow.boundingBox();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const settings = page.getByRole('dialog', { name: 'Settings' });
  await settings.getByText('Look and size', { exact: true }).click();
  const followSystem = settings.locator('label', { hasText: 'Follow system' });
  const followBefore = await followSystem.boundingBox();

  await settings.getByText('Dark', { exact: true }).click();

  expect(slowAfter).toEqual(slowBefore);
  expect(await followSystem.boundingBox()).toEqual(followBefore);
});

test('with reduced motion nothing in the window moves', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openApp(page);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();

  const moving = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('body *')]
      .filter((element) => {
        const style = getComputedStyle(element);
        const hasTransition = style.transitionDuration
          .split(',')
          .some((time) => parseFloat(time) > 0);
        return hasTransition || style.animationName !== 'none';
      })
      .map((element) => element.className),
  );

  expect(moving).toEqual([]);
});
