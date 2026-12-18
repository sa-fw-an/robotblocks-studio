import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { middleOf } from './pointer-page';

/** The two phone sizes the app is checked at, in portrait. */
export const PHONES = [
  { name: 'iPhone-size', width: 390, height: 844 },
  { name: 'Android-size', width: 360, height: 800 },
];

/** The dialogs the project menu opens that fill a phone's screen, by menu item and title. */
export const PROJECT_DIALOGS = [{ action: 'Examples…', title: 'Examples' }];

/** The phone's one bottom bar. */
export function bottomBar(page: Page): Locator {
  return page.getByRole('navigation', { name: 'Views' });
}

export async function openPalettes(page: Page): Promise<void> {
  await bottomBar(page).getByRole('button', { name: 'Palettes' }).tap();
  await expect(page.getByRole('navigation', { name: 'Palettes', exact: true })).toBeVisible();
}

export async function showView(page: Page, name: 'Blocks' | 'Stage' | 'Tools'): Promise<void> {
  await bottomBar(page).getByRole('tab', { name }).tap();
}

/** Opens the welcome tour from the toolbar: its own button, or on a narrow phone its item in More. */
export async function openTour(page: Page): Promise<void> {
  const toolbar = page.getByRole('banner', { name: 'Toolbar' });
  const button = toolbar.getByRole('button', { name: 'Take a tour' });
  if ((await button.count()) > 0) {
    await button.click();
    return;
  }
  await toolbar.getByRole('button', { name: 'More', exact: true }).click();
  await page
    .getByRole('menu', { name: 'More' })
    .getByRole('menuitem', { name: 'Take a tour' })
    .click();
}

/** Taps the middle of an element, as a finger would. */
export async function tap(page: Page, target: Locator): Promise<void> {
  const at = await middleOf(target);
  await page.touchscreen.tap(at.x, at.y);
}

/** Every button, text box, tab and switch on screen that is smaller than 44 px either way, by its name. */
export function smallControls(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const SMALLEST_TOUCH_PX = 44;
    const controls = document.querySelectorAll<HTMLElement>(
      'button:not(.rbs-palette-block), input:not([type="file"], [type="radio"], [type="checkbox"]), select, [role="tab"], [role="switch"]',
    );
    return (
      [...controls]
        .filter((control) => control.checkVisibility({ visibilityProperty: true }))
        // Blocks in the workspace get their own invisible touch padding.
        .filter((control) => control.closest('.rbs-surface') === null)
        // A closing popup's fading copy can't be pressed.
        .filter((control) => control.closest('[inert]') === null)
        .filter((control) => {
          const box = control.getBoundingClientRect();
          return box.width < SMALLEST_TOUCH_PX - 0.5 || box.height < SMALLEST_TOUCH_PX - 0.5;
        })
        .map((control) => control.getAttribute('aria-label') ?? control.textContent)
    );
  });
}

/** The parts of a phone's screen under its notch, rounded corners and home bar, in CSS pixels. */
export type SafeAreaInsets = { top: number; right: number; bottom: number; left: number };

const NO_INSETS: SafeAreaInsets = { top: 0, right: 0, bottom: 0, left: 0 };

/** Every text box on screen whose words are under 16 px, which a phone's browser zooms into, by its name. */
export function smallTextBoxes(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const SMALLEST_TEXT_PX = 16;
    const boxes = document.querySelectorAll<HTMLElement>(
      'input:not([type="checkbox"], [type="radio"], [type="file"]), select, textarea',
    );
    return [...boxes]
      .filter((box) => box.checkVisibility({ visibilityProperty: true }))
      .filter((box) => parseFloat(getComputedStyle(box).fontSize) < SMALLEST_TEXT_PX)
      .map((box) => box.getAttribute('aria-label') ?? box.id);
  });
}

/** Every button, text box and tab that sticks out of the screen, or into its insets, by its name. */
export function controlsOffScreen(page: Page, insets = NO_INSETS): Promise<string[]> {
  return page.evaluate((edges) => {
    // A control in a list that scrolls is reached by scrolling, so only fixed controls must be on screen.
    function isInScrollingArea(control: HTMLElement): boolean {
      for (let area = control.parentElement; area !== null; area = area.parentElement) {
        const isScrolling = ['auto', 'scroll'].includes(getComputedStyle(area).overflowY);
        if (isScrolling && area.scrollHeight > area.clientHeight) return true;
      }
      return false;
    }
    const controls = document.querySelectorAll<HTMLElement>('button, input, select, [role="tab"]');
    return [...controls]
      .filter((control) => control.checkVisibility({ visibilityProperty: true }))
      .filter((control) => control.closest('.rbs-surface') === null)
      .filter((control) => !isInScrollingArea(control))
      .filter((control) => {
        const box = control.getBoundingClientRect();
        const isOutside = box.left < edges.left || box.top < edges.top;
        return (
          isOutside ||
          box.right > innerWidth - edges.right ||
          box.bottom > innerHeight - edges.bottom
        );
      })
      .map((control) => control.getAttribute('aria-label') ?? control.textContent);
  }, insets);
}

/** Makes the browser report a phone's safe-area insets, as an iPhone's notch and home bar would. */
export async function setSafeAreaInsets(page: Page, insets: SafeAreaInsets): Promise<void> {
  const browser = await page.context().newCDPSession(page);
  await browser.send('Emulation.setSafeAreaInsetsOverride', { insets });
}

/** Pairs of the toolbar's parts (title, buttons, run controls) that lie over each other, by their names. */
export function overlappingToolbarParts(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const parts = [
      ...document.querySelectorAll<HTMLElement>(
        '.rbs-toolbar :is(.rbs-title, button:not(.rbs-title-name))',
      ),
    ];
    const boxes = parts.map((part) => ({
      name: part.getAttribute('aria-label') ?? part.textContent,
      box: part.getBoundingClientRect(),
    }));
    const overlaps: string[] = [];
    boxes.forEach((one, index) => {
      for (const other of boxes.slice(index + 1)) {
        const isApartSideways = one.box.right <= other.box.left || other.box.right <= one.box.left;
        const isApartUpDown = one.box.bottom <= other.box.top || other.box.bottom <= one.box.top;
        if (!isApartSideways && !isApartUpDown) overlaps.push(`${one.name} / ${other.name}`);
      }
    });
    return overlaps;
  });
}

/** Where an element is on the page, to the nearest whole px, so sub-pixel rounding never fails a check. */
export async function roundedBox(
  target: Locator,
): Promise<Record<'x' | 'y' | 'width' | 'height', number>> {
  const box = await target.boundingBox();
  if (box === null) throw new Error('The element is not on the page');
  return {
    x: Math.round(box.x),
    y: Math.round(box.y),
    width: Math.round(box.width),
    height: Math.round(box.height),
  };
}

/** Every dialog on screen that scrolls sideways or sticks out of the screen, by its name. */
export function dialogsThatDontFit(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const dialogs = document.querySelectorAll<HTMLElement>('[role="dialog"]');
    return [...dialogs]
      .filter((dialog) => dialog.checkVisibility({ visibilityProperty: true }))
      .filter((dialog) => {
        const box = dialog.getBoundingClientRect();
        const isOutside = Math.round(box.left) < 0 || Math.round(box.right) > innerWidth;
        return isOutside || dialog.scrollWidth > dialog.clientWidth;
      })
      .map((dialog) => dialog.getAttribute('aria-label') ?? dialog.className);
  });
}

/** How far the page scrolls sideways; 0 means nothing sticks out. */
export function sidewaysOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}
