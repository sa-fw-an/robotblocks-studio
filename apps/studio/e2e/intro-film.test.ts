import { expect, test } from '@playwright/test';
import { intro, presetPicker } from './app-page';

const TITLE_LOAD_MS = 1500;
const SETTLE_TIMEOUT = 15_000;
// The film paints its sky light 4 times a second, so this look sees several paintings.
const FILM_LOOK_MS = 2000;

test('a first visit plays the intro film, with Sound off, and Skip reaches the picker', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');

  await expect(intro(page).locator('canvas')).toBeAttached();
  const sound = intro(page).getByRole('button', { name: 'Sound off' });
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  await expect(intro(page).getByText('Once, the world was quiet.')).toBeVisible();
  await intro(page).getByRole('button', { name: 'Skip' }).click();

  await expect(presetPicker(page)).toBeVisible();
  await expect(intro(page)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('pressing Sound switches it on and the film keeps playing', async ({ page }) => {
  await page.goto('/');
  await intro(page).getByRole('button', { name: 'Sound off' }).click();

  await expect(intro(page).getByRole('button', { name: 'Sound on' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(presetPicker(page)).toHaveCount(0);
});

test('the film builds no shader again and again while it plays, which would stall it', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const counted = window as unknown as { shadersBuilt: number };
    counted.shadersBuilt = 0;
    const link = Reflect.get(WebGL2RenderingContext.prototype, 'linkProgram');
    WebGL2RenderingContext.prototype.linkProgram = function (program) {
      counted.shadersBuilt += 1;
      link.call(this, program);
    };
  });
  const shadersBuilt = () =>
    page.evaluate(() => (window as unknown as { shadersBuilt: number }).shadersBuilt);
  await page.goto('/');
  await expect(intro(page).getByText('Once, the world was quiet.')).toBeVisible();
  // The title's letters build theirs early in the film, once their font has loaded, so wait until two looks agree.
  let before = 0;
  await expect
    .poll(
      async () => {
        const last = before;
        before = await shadersBuilt();
        return before > 0 && before === last;
      },
      { intervals: [TITLE_LOAD_MS], timeout: SETTLE_TIMEOUT },
    )
    .toBe(true);

  await page.waitForTimeout(FILM_LOOK_MS);

  expect(await shadersBuilt()).toBe(before);
});

test('the film plays to its end, then the picker comes up', async ({ page }) => {
  test.slow();
  await page.goto('/');

  await expect(presetPicker(page)).toBeVisible({ timeout: 40000 });
  await expect(intro(page)).toHaveCount(0);
});

test('with reduced motion the intro is one still frame with Continue', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');

  const goOn = intro(page).getByRole('button', { name: 'Continue' });
  await expect(goOn).toBeFocused();
  await expect(intro(page).getByRole('button', { name: 'Skip' })).toHaveCount(0);
  await goOn.click();

  await expect(presetPicker(page)).toBeVisible();
});

test('on a tall phone the still title fits across the screen', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 891 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');

  const title = intro(page).getByRole('heading');
  await expect(title).toBeVisible();
  const box = await title.boundingBox();

  expect((box?.x ?? 0) + (box?.width ?? Infinity)).toBeLessThanOrEqual(412);
});
