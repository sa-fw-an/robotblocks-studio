import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { chooseFromProjectMenu, projectMenu } from './project-menu-page';
import { openExample } from './open-project-page';
import { workspaceBlocks } from './workspace-page';
import {
  countBackdropPixels,
  countDrawnPixels,
  openTestProject,
  readRecording,
  recordSoundAndDrawing,
} from './stage-page';
import { overlaps, readStackBoxes, readStageBox } from './stack-boxes';

const PHONE = { width: 390, height: 844 };

async function expectDialogsClosed(page: Page): Promise<void> {
  await expect(page.getByRole('dialog', { name: 'Examples' })).toHaveCount(0);
  await expect(projectMenu(page)).toHaveCount(0);
}

test('picking an example opens it as a new project and closes Examples and the project menu', async ({
  page,
}) => {
  await openApp(page);

  await openExample(page, 'Frere Jacques');

  await expectDialogsClosed(page);
});

test('Examples… in the project menu opens the same examples, and picking one closes them', async ({
  page,
}) => {
  await openApp(page);

  await page.getByRole('button', { name: 'Untitled project, project menu' }).click();
  await page
    .getByRole('dialog', { name: 'Project' })
    .getByRole('button', { name: /^Examples…/ })
    .click();
  const examples = page.getByRole('dialog', { name: 'Examples' });
  await examples
    .getByRole('button', { name: /Frere Jacques/ })
    .first()
    .click();

  await expect(examples).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Project' })).toHaveCount(0);
});

test.describe('on a phone', () => {
  test.use({ viewport: PHONE, hasTouch: true });

  test('picking an example closes Examples and the project menu there too', async ({ page }) => {
    await openApp(page);

    await openExample(page, 'Frere Jacques');

    await expectDialogsClosed(page);
  });
});

// Merging Frere Jacques into itself makes every action name clash, so the merged actions are renamed.
// The merge adds the same blocks again, collapsed ones too, so the workspace shows exactly twice as many.
test('Merge adds an example whose action names clash; Play runs with no error, and one Undo takes it back', async ({
  page,
}) => {
  await recordSoundAndDrawing(page);
  await openApp(page);
  await openExample(page, 'Frere Jacques');
  await expect(workspaceBlocks(page)).not.toHaveCount(0);
  const blocksBefore = await workspaceBlocks(page).count();

  await chooseFromProjectMenu(page, 'Examples…');
  const examples = page.getByRole('dialog', { name: 'Examples' });
  await examples.getByRole('button', { name: 'Frere Jacques', exact: true }).click();
  await page
    .getByRole('alertdialog', { name: 'Replace or merge?' })
    .getByRole('button', { name: 'Merge', exact: true })
    .click();

  await expectDialogsClosed(page);
  await expect(page.locator('.rbs-title-name')).toHaveText('Frere Jacques');
  await expect(workspaceBlocks(page)).toHaveCount(blocksBefore * 2);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  // Its instruments are samples, which start no oscillator, so the run is seen by its turtles drawing.
  await expect.poll(() => countDrawnPixels(page)).toBeGreaterThan(0);
  await expect(page.locator('#rbs-workspace .is-failed')).toHaveCount(0);
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(workspaceBlocks(page)).toHaveCount(blocksBefore);
});

// Musical tree plays the default synth, whose notes start oscillators the page can count.
test('an example picked from Examples plays its notes and draws on Play', async ({ page }) => {
  await recordSoundAndDrawing(page);
  await openApp(page);
  await openExample(page, 'Musical tree');
  await expectDialogsClosed(page);

  await page.getByRole('button', { name: 'Play', exact: true }).click();

  await expect.poll(async () => (await readRecording(page)).noteStarts.length).toBeGreaterThan(0);
  await expect.poll(() => countDrawnPixels(page)).toBeGreaterThan(0);
});

// Coin flip's avatars hold pictures, kept as files beside the example.
// Studio has media on already, so the thumbnails are drawn the moment the example shows.
test("an example's pictures open with it and show as thumbnails in their file slots", async ({
  page,
}) => {
  await openApp(page);
  await pickPreset(page, 'Studio');

  await openExample(page, 'Coin flip');

  const thumbnail = page.locator('.rbs-surface .rbs-file-thumbnail').first();
  await expect(thumbnail).toBeVisible();
  const width = await thumbnail.evaluate((image: HTMLImageElement) => image.naturalWidth);
  expect(width).toBeGreaterThan(0);
});

// Grand staff only shows a staff grid, which is painted on the backdrop; Zelda shows no grid.
test("opening an example gives a fresh stage, without the last project's staff grid", async ({
  page,
}) => {
  await openApp(page);
  await openTestProject(page, 'grand-staff.json');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect.poll(() => countBackdropPixels(page)).toBeGreaterThan(0);

  await openExample(page, 'Zelda');

  await expect.poll(() => countBackdropPixels(page)).toBe(0);
});

const WIDE_WINDOW = { width: 1440, height: 900 };
// The most crowded examples, whose stacks could most easily sit on top of each other or under the stage window.
const CROWDED_EXAMPLES = [
  'Twinkle twinkle',
  'Musical dimensions',
  'Silly canons',
  'CrosswordPuzzle',
];

test.describe('in a wide window', () => {
  test.use({ viewport: WIDE_WINDOW });

  for (const title of CROWDED_EXAMPLES) {
    test(`${title} opens with its stacks apart and clear of the stage`, async ({ page }) => {
      await openApp(page);
      await pickPreset(page, 'Studio');

      await openExample(page, title);

      const stage = await readStageBox(page);
      const boxes = await readStackBoxes(page);
      expect(boxes.length).toBeGreaterThan(0);
      const touching = boxes.filter((box, index) =>
        boxes.slice(index + 1).some((other) => overlaps(box, other)),
      );
      expect(touching).toEqual([]);
      expect(boxes.filter((box) => overlaps(box, stage))).toEqual([]);
    });
  }
});

test('the Examples search box and title stay in view while the list scrolls under them', async ({
  page,
}) => {
  await openApp(page);
  await pickPreset(page, 'Studio');
  await chooseFromProjectMenu(page, 'Examples…');
  const examples = page.getByRole('dialog', { name: 'Examples' });
  const search = examples.getByRole('searchbox', { name: 'Find an example' });
  const before = await search.boundingBox();

  await examples.locator('.rbs-dialog-body').evaluate((body) => {
    body.scrollBy(0, 400);
  });

  await expect(examples.getByRole('heading', { name: 'Examples' })).toBeInViewport();
  await expect(search).toBeInViewport();
  const after = await search.boundingBox();
  expect(after?.y).toBeLessThan(before?.y ?? 0);
  expect(after?.y).toBeGreaterThan(0);
});
