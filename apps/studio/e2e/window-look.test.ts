import { expect, test } from '@playwright/test';
import { chooseProjectAction, openApp, pickPreset } from './app-page';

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

test('a toolbar button with words is as quiet as the icon buttons, not the browser’s raw button', async ({
  page,
}) => {
  await openApp(page);
  await pickPreset(page, 'Studio');
  const settings = page.getByRole('button', { name: 'Settings', exact: true });
  const addFile = page.getByRole('button', { name: 'Add a picture, sound or data file…' });

  const look = (button: typeof settings) =>
    button.evaluate((element) => {
      const style = getComputedStyle(element);
      return [style.borderStyle, style.backgroundColor, style.height, style.borderRadius];
    });

  expect(await look(addFile)).toEqual(await look(settings));
});

test('a file box in a dialog has a button like the dialog’s other buttons', async ({ page }) => {
  // Colours fade as the dialog opens; without motion both are read at their resting colour.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openApp(page);
  await chooseProjectAction(page, 'My projects…');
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

test('on a wide window the run tray sits in the middle of the toolbar', async ({ page }) => {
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
  await chooseProjectAction(page, 'Tools…');
  const tools = page.getByRole('dialog', { name: 'Tools' });
  const close = tools.getByRole('button', { name: 'Close Tools' });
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
