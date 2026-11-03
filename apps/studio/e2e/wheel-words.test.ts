import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp, workspace } from './app-page';
import { smallControls } from './phone-page';
import { openTestProject } from './stage-page';

// A laptop, and the narrowest window that still draws wheels; a phone shows lists instead (08 §11.2).
const VIEWPORTS = [
  { width: 1280, height: 800 },
  { width: 600, height: 900 },
];
const PHONE = { width: 390, height: 844 };

// Every wheel picker, by the slot each one opens from in the test project.
const WHEEL_SLOTS = [
  /^beats: 1$/,
  /^colour: /,
  /^pitch: sol/,
  /^value: 1\/4$/,
  /^instrument: /,
  /^drum: /,
];

// Runs in the page: the words that stick out of their wedge, checked at points all round each word's box.
function findWordsOutsideWedges(): string[] {
  const POINTS_PER_EDGE = 6;
  const outside: string[] = [];
  for (const word of document.querySelectorAll<SVGTextElement>('.rbs-wheel-word')) {
    const wedge = word.previousElementSibling;
    if (!(wedge instanceof SVGPathElement)) throw new Error('A wheel word has no wedge before it');
    const box = word.getBBox();
    // A word turned along the radius has its box in its own turned space; this takes it to the wedge's.
    const toWedge = word.transform.baseVal.consolidate()?.matrix ?? new DOMMatrix();
    for (let step = 0; step <= POINTS_PER_EDGE; step++) {
      const across = box.x + (box.width * step) / POINTS_PER_EDGE;
      const down = box.y + (box.height * step) / POINTS_PER_EDGE;
      const points = [
        new DOMPoint(across, box.y),
        new DOMPoint(across, box.y + box.height),
        new DOMPoint(box.x, down),
        new DOMPoint(box.x + box.width, down),
      ];
      if (points.some((point) => !wedge.isPointInFill(point.matrixTransform(toWedge)))) {
        outside.push(word.textContent);
        break;
      }
    }
  }
  return outside;
}

// Runs in the page: the words the typed-value box and OK in the middle lie over.
function findWordsUnderMiddle(): string[] {
  const middle = document.querySelector('.rbs-wheel-middle form')?.getBoundingClientRect();
  if (middle === undefined) throw new Error('The wheel has no box in its middle');
  return [...document.querySelectorAll('.rbs-wheel-word')]
    .filter((word) => {
      const box = word.getBoundingClientRect();
      const isApart =
        box.right <= middle.left ||
        box.left >= middle.right ||
        box.bottom <= middle.top ||
        box.top >= middle.bottom;
      return !isApart;
    })
    .map((word) => word.textContent);
}

// Opens the test project, then the picker of one of its slots.
async function openPicker(page: Page, slot: RegExp): Promise<void> {
  await openApp(page);
  await openTestProject(page, 'every-picker.json');
  // Settings closes with My Projects and hands focus back to its button, so wait for that first.
  await expect(page.getByRole('dialog', { name: 'My Projects' })).toBeHidden();
  // By keyboard, so no banner or card over the slot can take the press.
  await workspace(page).getByRole('button', { name: slot }).focus();
  await page.keyboard.press('Enter');
}

// Opens the wheel picker of one of the test project's slots.
async function openWheel(page: Page, slot: RegExp): Promise<Locator> {
  await openPicker(page, slot);
  // Found by its class, as on a phone the Settings dialog can still be open behind it.
  const wheel = page.locator('.rbs-picker-panel .rbs-wheel');
  await expect(wheel).toBeVisible();
  return wheel;
}

for (const viewport of VIEWPORTS) {
  test.describe(`at ${viewport.width} × ${viewport.height}`, () => {
    test.use({ viewport });

    for (const slot of WHEEL_SLOTS) {
      test(`every word on the wheel for ${slot.source} fits inside its wedge`, async ({ page }) => {
        const wheel = await openWheel(page, slot);

        expect(await page.evaluate(findWordsOutsideWedges)).toEqual([]);
        expect(await page.evaluate(findWordsUnderMiddle)).toEqual([]);
        // A wedge on the inner ring can change the words on the outer ring, like a family of instruments.
        const innerWedges = wheel.getByRole('radiogroup').first().getByRole('radio');
        for (const wedge of await innerWedges.all()) {
          // A dispatched click, as a half-ring wedge's middle lies under the box in the middle.
          await wedge.dispatchEvent('click');
          expect(await page.evaluate(findWordsOutsideWedges)).toEqual([]);
        }
      });
    }
  });
}

test('a press on an inner wedge, in a corner of the square around the middle, picks it', async ({
  page,
}) => {
  const wheel = await openWheel(page, /^colour: /);
  const box = await wheel.boundingBox();
  const viewBox = await wheel.locator('svg').getAttribute('viewBox');
  if (box === null || viewBox === null) throw new Error('The wheel is not on the page');
  // Just outside the middle's 84 px, up and to the right: the inner ring's second wedge.
  const scale = box.width / Number(viewBox.split(' ')[2]);
  const reach = (84 + 10) * Math.SQRT1_2 * scale;
  await page.mouse.click(box.x + box.width / 2 + reach, box.y + box.height / 2 - reach);

  const innerWedges = wheel.getByRole('radiogroup').first().getByRole('radio');
  await expect(innerWedges.nth(1)).toHaveAttribute('aria-checked', 'true');
});

test('a wheel alone sits in a round panel that hugs it, with no empty corners', async ({
  page,
}) => {
  // The panel grows in as it opens; without motion both boxes are measured at their resting size.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const wheel = await openWheel(page, /^drum: /);
  const panel = page.locator('.rbs-picker-panel');
  const wheelBox = await wheel.boundingBox();
  const panelBox = await panel.boundingBox();

  await expect(panel).toHaveCSS('border-radius', '50%');
  // Only a thin rim of panel shows round the wheel.
  expect((panelBox?.width ?? 0) - (wheelBox?.width ?? 0)).toBeLessThan(20);
});

test.describe('on a phone', () => {
  test.use({ viewport: PHONE });

  for (const slot of WHEEL_SLOTS) {
    test(`the picker for ${slot.source} shows its choices as lists of full touch targets`, async ({
      page,
    }) => {
      await openPicker(page, slot);
      const lists = page.locator('.rbs-picker-panel .rbs-wheel-list');
      await expect(lists).toBeVisible();
      await expect(page.locator('.rbs-picker-panel .rbs-wheel')).toHaveCount(0);
      expect(await smallControls(page)).toEqual([]);

      const second = lists.getByRole('radiogroup').first().getByRole('radio').nth(1);
      await second.click();
      await expect(second).toHaveAttribute('aria-checked', 'true');
    });
  }
});
