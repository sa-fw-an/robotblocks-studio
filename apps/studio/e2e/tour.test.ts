import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp, openAppAtPicker, presetPicker } from './app-page';
import { chooseLanguage } from './settings-page';
import { inWorkspace, workspace, workspaceBlocks } from './workspace-page';
import { choosePalette, paletteBlock } from './palette-page';
import { bodyOf, middleOf, mouseDrag } from './pointer-page';
import { controlsOffScreen } from './phone-page';

const STAGE_WORDS = 'The stage shows what your program draws and moves.';
const SLIDE_COUNT = 21;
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

// The compass button, or its item in More when the toolbar is too narrow for it.
async function openTourFromToolbar(page: Page): Promise<void> {
  const button = page.getByRole('button', { name: 'Take a tour' });
  if ((await button.count()) > 0) {
    await button.click();
    return;
  }
  await page.getByRole('button', { name: 'More' }).click();
  await page
    .getByRole('menu', { name: 'More' })
    .getByRole('menuitem', { name: 'Take a tour' })
    .click();
}

async function startPointerTour(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Take a tour' }).click();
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
  const one = await first.boundingBox();
  const other = await second.boundingBox();
  if (one === null || other === null) throw new Error('Both parts must be drawn');
  const isBeside = one.x + one.width <= other.x || other.x + other.width <= one.x;
  const isAboveOrBelow = one.y + one.height <= other.y || other.y + other.height <= one.y;
  return !isBeside && !isAboveOrBelow;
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

// Presses Next until the slide with this title shows.
async function goToSlide(page: Page, title: string): Promise<void> {
  const words = slides(page).locator('[aria-live="polite"]');
  while (!(await words.innerText()).includes(title)) {
    await slides(page).getByRole('button', { name: 'Next slide' }).click();
  }
}

// Animations still running in the page, by name. A finished one is not counted.
function runningAnimations(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    document
      .getAnimations()
      .filter((animation) => animation.playState === 'running')
      .map((animation) => (animation instanceof CSSAnimation ? animation.animationName : 'other')),
  );
}

for (const size of [
  { name: 'laptop', viewport: { width: 1280, height: 720 }, isMobile: false },
  { name: 'phone', viewport: { width: 390, height: 844 }, isMobile: true },
]) {
  test.describe(`on a ${size.name}`, () => {
    test.use({ viewport: size.viewport, hasTouch: size.isMobile, isMobile: size.isMobile });

    test('the first visit: the picker opens the slides; a later visit does not, and the compass does', async ({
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
      await expect(slides(page)).toHaveCount(0);
      await openTourFromToolbar(page);
      await expect(slides(page)).toContainText(`1/${SLIDE_COUNT}`);
    });

    test('every slide fits its picture inside the slide and its controls on screen', async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await openAppAtPicker(page);
      await pickMusic(page);
      await page.keyboard.press('Escape');
      await openTourFromToolbar(page);

      for (let slide = 1; slide <= SLIDE_COUNT; slide++) {
        await expect(slides(page)).toContainText(`${slide}/${SLIDE_COUNT}`);
        expect(await partsOutsidePicture(page), `slide ${slide}`).toEqual([]);
        expect(await controlsOffScreen(page), `slide ${slide}`).toEqual([]);
        if (slide < SLIDE_COUNT) await page.keyboard.press('ArrowRight');
      }
    });
  });
}

for (const size of [
  { name: 'laptop', viewport: { width: 1280, height: 720 } },
  { name: 'tablet', viewport: { width: 1024, height: 768 } },
]) {
  test(`on a ${size.name} the welcome card covers neither the stage nor the blocks`, async ({
    page,
  }) => {
    await page.setViewportSize(size.viewport);
    await openAppAtPicker(page);
    await pickMusic(page);
    const stage = page.locator('[data-rbs-target="stage"]');

    for (let slide = 1; slide <= WELCOME_COUNT; slide++) {
      await expect(slides(page)).toContainText(`${slide}/${WELCOME_COUNT}`);
      expect(await doOverlap(slides(page), stage), `slide ${slide}`).toBe(false);
      expect(await doOverlap(slides(page), workspaceBlocks(page).first())).toBe(false);
      if (slide < WELCOME_COUNT) await page.keyboard.press('ArrowRight');
    }
  });
}

test('the Help menu opens all the slides', async ({ page }) => {
  await openApp(page);

  await page.getByRole('button', { name: 'Help', exact: true }).click();
  await page
    .getByRole('menu', { name: 'Help' })
    .getByRole('menuitem', { name: 'Take a tour' })
    .click();

  await expect(slides(page)).toContainText(`1/${SLIDE_COUNT}`);
});

test('on a phone the slides fill the screen as a sheet', async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  await openApp(page);
  await page.getByRole('button', { name: 'Take a tour' }).click();
  await expect.poll(() => runningAnimations(page)).toEqual([]);

  const box = await slides(page).boundingBox();

  expect(box).toEqual({ x: 0, y: 0, width: 390, height: 844 });
  await page.close();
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

test('"the tour plugin runs and skips hidden targets": a hidden stage is left out', async ({
  page,
}) => {
  await openApp(page);
  await page.locator('[data-rbs-target="stage"]').evaluate((stage) => {
    stage.setAttribute('hidden', '');
  });

  await startPointerTour(page);
  const steps = await readAllSteps(page);

  expect(steps).toHaveLength(4);
  expect(steps.join(' ')).not.toContain(STAGE_WORDS);
});

test('arrow keys move between slides, and Escape closes them with focus back on the tour button', async ({
  page,
}) => {
  await openApp(page);
  await page.getByRole('button', { name: 'Take a tour' }).click();

  await page.keyboard.press('ArrowRight');
  await expect(slides(page).locator('[aria-live="polite"]')).toContainText(
    `Slide 2 of ${SLIDE_COUNT}Meet the turtle!`,
  );
  await page.keyboard.press('Escape');

  await expect(slides(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Take a tour' })).toBeFocused();
});

test('the slides settle: no animation is left running after a slide change', async ({ page }) => {
  await openApp(page);
  await page.getByRole('button', { name: 'Take a tour' }).click();
  expect(await runningAnimations(page)).toContain('tour-open');

  await page.keyboard.press('ArrowRight');

  await expect.poll(() => runningAnimations(page)).toEqual([]);
});

test('with reduced motion the slides change with no animation at all', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openApp(page);
  await page.getByRole('button', { name: 'Take a tour' }).click();

  await page.keyboard.press('ArrowRight');

  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test('right to left, the slides stay on screen and the arrow keys follow the reading direction', async ({
  page,
}) => {
  await openApp(page);
  await chooseLanguage(page, 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');

  await page.getByRole('button', { name: 'خذ جولة' }).click();
  await page.keyboard.press('ArrowLeft');

  const window = page.getByRole('dialog', { name: 'جولة الترحيب' });
  await expect(window).toContainText('تعرّف على السلحفاة!');
  expect(await controlsOffScreen(page)).toEqual([]);
});

test("the delete slide's picture lists the real block menu's items, in its order", async ({
  page,
}) => {
  await openApp(page);
  await choosePalette(page, 'Graphics');
  await mouseDrag(
    page,
    await middleOf(paletteBlock(page, 'forward 100')),
    await inWorkspace(page, { x: 200, y: 150 }),
  );
  const at = await bodyOf(workspaceBlocks(page).first());
  await page.mouse.click(at.x, at.y, { button: 'right' });
  const realItems = await page.getByRole('menuitem').allInnerTexts();
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Take a tour' }).click();
  await goToSlide(page, 'Delete, trash and undo');
  const pictureItems = await slides(page).locator('.tour-menu button').allInnerTexts();

  expect(pictureItems).toEqual(realItems);
});
