import { expect, test } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { chooseFromProjectMenu } from './project-menu-page';
import { fakeConnection, SILENT_SERVER } from './server-page';
import { setServerAddress, turnOnPlugins } from './settings-page';

test.use({ viewport: { width: 1280, height: 800 } });

test('Settings scrolls with the same thin, quiet scrollbar as the palette bar', async ({
  page,
}) => {
  await openApp(page);
  const readScrollbar = (selector: string) =>
    page.locator(selector).evaluate((element) => {
      const style = getComputedStyle(element);
      return [style.scrollbarWidth, style.scrollbarColor];
    });
  await page.getByRole('button', { name: 'Settings', exact: true }).click();

  const settingsScrollbar = await readScrollbar('.rbs-settings-page');

  expect(settingsScrollbar).toEqual(await readScrollbar('.rbs-palette-bar'));
  expect(settingsScrollbar[1]).not.toBe('auto');
});

test('a plugin’s toolbar button is as quiet as the window’s own, not the browser’s raw button', async ({
  page,
}) => {
  await fakeConnection(page, ['ai']);
  await openApp(page);
  await setServerAddress(page, SILENT_SERVER);
  await turnOnPlugins(page, ['Ask']);
  // Setting the address left the pointer on Settings, which would show its hover look.
  await page.mouse.move(600, 400);
  const settings = page.getByRole('button', { name: 'Settings', exact: true });
  const ask = page.getByRole('button', { name: 'Ask AI' });

  const look = (button: typeof settings) =>
    button.evaluate((element) => {
      const style = getComputedStyle(element);
      return [style.borderStyle, style.backgroundColor, style.height, style.borderRadius];
    });

  await expect.poll(async () => await look(settings)).toEqual(await look(ask));
});

test('full screen’s Back to window is as quiet as the stage’s icon buttons, on the same line', async ({
  page,
}) => {
  await openApp(page);
  await page.getByRole('button', { name: 'Maximize the stage' }).click();
  const clear = page.getByRole('button', { name: 'Clear the stage' });
  const back = page.getByRole('button', { name: 'Back to window' });

  const look = (button: typeof clear) =>
    button.evaluate((element) => {
      const style = getComputedStyle(element);
      const box = element.getBoundingClientRect();
      // Rounded, since the header may sit a fraction of a pixel off the grid.
      const middle = Math.round(box.top + box.height / 2);
      return [style.borderStyle, style.backgroundColor, style.height, style.borderRadius, middle];
    });

  expect(await look(back)).toEqual(await look(clear));
});

test('a file box in a dialog has a button like the dialog’s other buttons', async ({ page }) => {
  // Colours fade as the dialog opens; without motion both are read at their resting colour.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openApp(page);
  await chooseFromProjectMenu(page, 'Open…');
  const myProjects = page.getByRole('dialog', { name: 'My projects' });
  const newProject = myProjects.getByRole('button', { name: 'New project' });
  // Chrome opens project files with its own picker and a plain button, so the backup's file box is read.
  const openFile = myProjects.locator('label', { hasText: 'Import backup…' });

  const buttonLook = await newProject.evaluate((button) => {
    const style = getComputedStyle(button);
    return [style.borderRadius, style.backgroundColor, style.borderTopColor];
  });
  const fileLook = await openFile.evaluate((picker) => {
    const style = getComputedStyle(picker);
    return [style.borderRadius, style.backgroundColor, style.borderTopColor];
  });

  expect(fileLook).toEqual(buttonLook);
});

test('on a wide window the run buttons sit in the middle of the toolbar', async ({ page }) => {
  await openApp(page);
  await pickPreset(page, 'Studio');

  const tray = await page.locator('.rbs-run').boundingBox();

  const middle = (tray?.x ?? 0) + (tray?.width ?? 0) / 2;
  expect(Math.abs(middle - 1280 / 2)).toBeLessThan(1);
});

// The tip hangs inward from the button's end, so however long its words are, the dialog's edge can't cut it off.
test("a dialog's close button shows its whole tip inside the dialog, not cut off at its edge", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openApp(page);
  await pickPreset(page, 'Studio');
  await chooseFromProjectMenu(page, 'Examples…');
  const examples = page.getByRole('dialog', { name: 'Examples' });
  const close = examples.getByRole('button', { name: 'Close Examples' });
  await close.hover();

  const isInside = await close.evaluate((button) => {
    const dialog = button.closest('[role="dialog"]')?.getBoundingClientRect();
    const own = button.getBoundingClientRect();
    const tip = getComputedStyle(button, '::after');
    const left = own.left + parseFloat(tip.left);
    const right = left + parseFloat(tip.width);
    return dialog !== undefined && left >= dialog.left && right <= own.right + 0.5;
  });
  expect(isInside).toBe(true);
});

test('hovering a workspace corner button shows its words above it, inside the window', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openApp(page);
  await pickPreset(page, 'Studio');
  const zoomIn = page.getByRole('button', { name: 'Zoom in' });
  await zoomIn.hover();

  const tip = await zoomIn.evaluate((button) => {
    const own = button.getBoundingClientRect();
    const style = getComputedStyle(button, '::after');
    const right = own.left + parseFloat(style.left) + parseFloat(style.width);
    const bottom = own.top + parseFloat(style.top) + parseFloat(style.height);
    return { words: style.content, shown: style.visibility, isAbove: bottom <= own.top, right };
  });
  expect(tip).toMatchObject({ words: '"Zoom in"', shown: 'visible', isAbove: true });
  expect(tip.right).toBeLessThanOrEqual(1280);
});

// The open trash panel sits just above its button, so a tip shown there would be half hidden under it.
test('once the trash is open, its button hides its tip, which the panel would cover', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openApp(page);
  const trash = page.getByRole('button', { name: 'Trash', exact: true });

  await trash.click();

  await expect(page.locator('.rbs-trash-panel')).toBeVisible();
  await trash.hover();
  const tipShown = await trash.evaluate((button) => getComputedStyle(button, '::after').visibility);
  expect(tipShown).toBe('hidden');
});

test('while the trash is open, the tip of a button beside it shows over the panel', async ({
  page,
}) => {
  await openApp(page);
  await page.getByRole('button', { name: 'Trash', exact: true }).click();
  await page.getByRole('button', { name: 'Select blocks', exact: true }).hover();

  const layerOf = (selector: string) =>
    page.locator(selector).evaluate((part) => Number(getComputedStyle(part).zIndex));
  expect(await layerOf('.rbs-workspace-buttons')).toBeGreaterThan(
    await layerOf('.rbs-trash-panel'),
  );
});
