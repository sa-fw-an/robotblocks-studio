import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { turnOnPlugins } from './settings-page';
import { workspaceBlocks } from './workspace-page';
import { choosePalette, paletteBlocks } from './palette-page';
import { showTool } from './tool-page';
import type { Point } from './pointer-page';

const BOUNCY_NAMES = /bounce|pop|jump|wiggle|pulse|shake|spring/i;

// Where a popup grows from, in px from its own unmoved top left corner, and its unmoved box.
function readGrowth(popup: Locator) {
  return popup.evaluate((element: HTMLElement) => {
    const [x = '', y = ''] = getComputedStyle(element).transformOrigin.split(' ');
    return {
      origin: { x: parseFloat(x), y: parseFloat(y) },
      box: {
        left: parseFloat(element.style.left),
        top: parseFloat(element.style.top),
        width: element.offsetWidth,
        height: element.offsetHeight,
      },
    };
  });
}

function expectNear(actual: Point, expected: Point): void {
  expect(Math.abs(actual.x - expected.x)).toBeLessThan(1);
  expect(Math.abs(actual.y - expected.y)).toBeLessThan(1);
}

// Opens the workspace menu in an empty spot near the bottom of the window.
async function openWorkspaceMenu(page: Page): Promise<void> {
  await openApp(page);
  await pickPreset(page, 'Skip');
  const viewport = page.viewportSize() ?? { width: 0, height: 0 };
  await page.mouse.click(viewport.width / 2, viewport.height - 120, { button: 'right' });
  await expect(page.getByRole('menu')).toBeVisible();
}

test('a menu grows from the point it opened at, even when it flips to stay on screen', async ({
  page,
}) => {
  await openApp(page);
  await pickPreset(page, 'Skip');
  const viewport = page.viewportSize() ?? { width: 0, height: 0 };
  const at = { x: viewport.width - 40, y: viewport.height - 120 };

  await page.mouse.click(at.x, at.y, { button: 'right' });

  const { origin, box } = await readGrowth(page.getByRole('menu'));
  expect(box.left + box.width).toBeLessThanOrEqual(viewport.width);
  expect(box.top + box.height).toBeLessThanOrEqual(viewport.height);
  expectNear(origin, { x: at.x - box.left, y: at.y - box.top });
});

test("a picker grows from its slot's middle, kept on the picker's edge", async ({ page }) => {
  await openApp(page);
  await choosePalette(page, 'Number');
  await paletteBlocks(page)
    .and(page.getByRole('treeitem', { name: 'abs -5' }))
    .click();
  const valueBox = workspaceBlocks(page).first().getByRole('button', { name: 'number: -5' });
  const slot = await valueBox.boundingBox();

  await valueBox.click();

  const { origin, box } = await readGrowth(page.getByRole('dialog'));
  const middle = {
    x: (slot?.x ?? 0) + (slot?.width ?? 0) / 2,
    y: (slot?.y ?? 0) + (slot?.height ?? 0) / 2,
  };
  const onEdge = (value: number, length: number) => Math.min(length, Math.max(0, value));
  expectNear(origin, {
    x: onEdge(middle.x - box.left, box.width),
    y: onEdge(middle.y - box.top, box.height),
  });
});

test('a closing menu contracts as a copy that is then removed, and focus goes back at once', async ({
  page,
}) => {
  await openWorkspaceMenu(page);

  // Pressed and read in one go, one frame apart, so the 150 ms contraction is surely still running.
  const justClosed = await page.evaluate(async () => {
    const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true });
    document.activeElement?.dispatchEvent(escape);
    await new Promise((resolve) => requestAnimationFrame(resolve));
    const copy = document.querySelector('.rbs-menu.is-closing');
    return {
      isMenuOpen: document.querySelector('[role="menu"]') !== null,
      isCopyHidden: copy?.getAttribute('aria-hidden') === 'true',
      contraction: copy?.getAnimations()[0]?.playState,
      isFocusInCopy: document.activeElement?.closest('.is-closing') != null,
    };
  });

  expect(justClosed).toEqual({
    isMenuOpen: false,
    isCopyHidden: true,
    contraction: 'running',
    isFocusInCopy: false,
  });
  await expect(page.locator('.is-closing')).toHaveCount(0);
});

test('with reduced motion a closing menu leaves no copy', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openWorkspaceMenu(page);

  await page.keyboard.press('Escape');

  await expect(page.getByRole('menu')).toHaveCount(0);
  expect(await page.locator('.is-closing').count()).toBe(0);
});

test("an icon's tip grows out of its button and fades back into it", async ({ page }) => {
  await openApp(page);
  const settings = page.getByRole('button', { name: 'Settings', exact: true });
  const readTip = () =>
    settings.evaluate((button) => {
      const tip = getComputedStyle(button, '::after');
      return { motion: tip.transitionProperty, origin: tip.transformOrigin, shown: tip.visibility };
    });

  await settings.hover();
  await expect.poll(async () => (await readTip()).shown).toBe('visible');
  const shown = await readTip();
  await page.mouse.move(0, 0);

  expect(shown.motion).toBe('opacity, scale, visibility');
  // Grows from its top middle, the side that touches the button.
  expect(shown.origin.split(' ')[1]).toBe('0px');
  await expect.poll(async () => (await readTip()).shown).toBe('hidden');
});

test('no style makes a control jump: no pressed-state moves and no bouncy keyframes', async ({
  page,
}) => {
  await openApp(page);

  const jumpy = await page.evaluate(
    ({ source, flags }) => {
      const found: string[] = [];
      const visit = (rules: CSSRuleList) => {
        for (const rule of rules) {
          if (rule instanceof CSSStyleRule && rule.selectorText.includes(':active')) {
            if (rule.style.transform !== '' || rule.style.scale !== '')
              found.push(rule.selectorText);
          }
          if (rule instanceof CSSKeyframesRule && new RegExp(source, flags).test(rule.name)) {
            found.push(rule.name);
          }
          if (rule instanceof CSSGroupingRule) visit(rule.cssRules);
        }
      };
      for (const sheet of document.styleSheets) visit(sheet.cssRules);
      return found;
    },
    { source: BOUNCY_NAMES.source, flags: BOUNCY_NAMES.flags },
  );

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

test('a minimized window shrinks calmly toward the tray, and comes back at once', async ({
  page,
}) => {
  await openApp(page);
  await pickPreset(page, 'Music');
  await turnOnPlugins(page, ['Tempo']);
  const tempo = await showTool(page, 'Tempo');

  await tempo.getByRole('button', { name: 'Minimize' }).click();

  // A minimized window is inert and hidden from screen readers, so it is found by its mark, not its role.
  const minimized = page.locator('.rbs-tool-window[data-minimized]');
  await expect(minimized).toHaveCSS('scale', '0.6');
  expect(await minimized.evaluate((frame) => getComputedStyle(frame).transitionProperty)).toBe(
    'opacity, scale, translate, visibility',
  );
  await page.getByRole('button', { name: 'Bring back Tempo' }).click();
  await expect(tempo).toBeFocused();
});
