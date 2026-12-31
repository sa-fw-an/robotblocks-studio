import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { boxOf } from './pointer-page';
import { overlaps } from './stack-boxes';
import { answerPicker, openApp, openAppAtPicker, presetPicker } from './app-page';
import { openTour } from './help-page';
import { workspace, workspaceBlocks } from './workspace-page';
import { chooseFromProjectMenu } from './project-menu-page';
import { controlsOffScreen } from './phone-page';

// Without a server, as here, the Ask and Planet slides are left out.
const SLIDE_COUNT = 20;
const WELCOME_COUNT = 5;

function slides(page: Page): Locator {
  return page.getByRole('dialog', { name: 'Welcome tour' });
}

function pointerCard(page: Page): Locator {
  return page.getByRole('dialog', { name: 'Guided tour' });
}

async function pickMusic(page: Page): Promise<void> {
  await presetPicker(page).getByRole('radio', { name: 'Music', exact: true }).click();
  await presetPicker(page).getByRole('button', { name: 'Start' }).click();
}

async function startPointerTour(page: Page): Promise<void> {
  await openTour(page);
  await slides(page).getByRole('button', { name: 'Show me around' }).click();
  await expect(pointerCard(page)).toBeFocused();
}

// Presses Next until the last step, which says Done, and gives back each step's words.
async function readAllSteps(page: Page): Promise<string[]> {
  const words = [await pointerCard(page).innerText()];
  const next = pointerCard(page).getByRole('button', { name: 'Next' });
  while ((await next.count()) > 0) {
    await next.click();
    words.push(await pointerCard(page).innerText());
  }
  return words;
}

// Whether two parts of the page cover each other.
async function doOverlap(first: Locator, second: Locator): Promise<boolean> {
  return overlaps(await boxOf(first), await boxOf(second));
}

// The parts of the open slide's picture that reach outside the picture's box, by class name.
function partsOutsidePicture(page: Page): Promise<string[]> {
  return slides(page)
    .locator('.tour-picture')
    .evaluate((picture) => {
      const box = picture.getBoundingClientRect();
      const parts = [...picture.querySelectorAll<HTMLElement>('.tour-picture-art > *')];
      return parts
        .filter((part) => {
          const edge = part.getBoundingClientRect();
          return (
            edge.left < box.left - 1 ||
            edge.right > box.right + 1 ||
            edge.top < box.top - 1 ||
            edge.bottom > box.bottom + 1
          );
        })
        .map((part) => part.className);
    });
}

for (const size of [
  { name: 'laptop', viewport: { width: 1280, height: 720 }, isMobile: false },
  { name: 'phone', viewport: { width: 390, height: 844 }, isMobile: true },
]) {
  test.describe(`on a ${size.name}`, () => {
    test.use({ viewport: size.viewport, hasTouch: size.isMobile, isMobile: size.isMobile });

    test('every slide fits its picture inside the slide and its controls on screen', async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await openAppAtPicker(page);
      await answerPicker(page, 'Music');
      await openTour(page);

      for (let slide = 1; slide <= SLIDE_COUNT; slide++) {
        await expect(slides(page)).toContainText(`${slide}/${SLIDE_COUNT}`);
        expect(await partsOutsidePicture(page), `slide ${slide}`).toEqual([]);
        expect(await controlsOffScreen(page), `slide ${slide}`).toEqual([]);
        if (slide < SLIDE_COUNT) await page.keyboard.press('ArrowRight');
      }
    });
  });
}

test('the first visit: the picker opens the slides; a later visit does not, and the Help menu does', async ({
  page,
}) => {
  await openAppAtPicker(page);
  await pickMusic(page);
  await expect(slides(page)).toBeFocused();
  await expect(slides(page)).toContainText(`1/${WELCOME_COUNT}`);
  await expect(slides(page)).toContainText('Welcome to RobotBlocks Studio');
  expect(await controlsOffScreen(page)).toEqual([]);

  await slides(page).getByRole('button', { name: 'Next slide' }).click();
  await expect(slides(page)).toContainText('Play and Stop');
  await page.reload();

  // The workspace shows the app is ready.
  await expect(workspace(page)).toBeVisible();
  await expect(presetPicker(page)).toHaveCount(0);
  await expect(slides(page)).toHaveCount(0);
  await openTour(page);
  await expect(slides(page)).toContainText(`1/${SLIDE_COUNT}`);
});

test('on a tablet the welcome card covers neither the stage nor the blocks', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await openAppAtPicker(page);
  await pickMusic(page);
  const stage = page.locator('[data-rbs-target="stage"]');

  for (let slide = 1; slide <= WELCOME_COUNT; slide++) {
    await expect(slides(page)).toContainText(`${slide}/${WELCOME_COUNT}`);
    expect(await doOverlap(slides(page), stage), `slide ${slide}`).toBe(false);
    expect(await doOverlap(slides(page), workspaceBlocks(page).first())).toBe(false);
    if (slide < WELCOME_COUNT) await page.keyboard.press('ArrowRight');
  }

  // A dialog opened meanwhile lies over the card.
  await chooseFromProjectMenu(page, 'Open…');
  const layerOf = (part: Locator) =>
    part.evaluate((element) => Number(getComputedStyle(element).zIndex));
  expect(await layerOf(slides(page))).toBeLessThan(
    await layerOf(page.getByRole('dialog', { name: 'My Projects' })),
  );
});

test('"Show me around" runs the five pointer steps, and Done goes back to the slides', async ({
  page,
}) => {
  await openApp(page);
  await startPointerTour(page);
  await expect(pointerCard(page)).toContainText('Step 1 of 5');

  const steps = await readAllSteps(page);
  await pointerCard(page).getByRole('button', { name: 'Done' }).click();

  expect(steps).toHaveLength(5);
  await expect(pointerCard(page)).toHaveCount(0);
  await expect(slides(page)).toBeFocused();
});
