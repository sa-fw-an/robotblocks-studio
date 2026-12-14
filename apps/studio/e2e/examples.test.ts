import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import {
  chooseProjectAction,
  expectSettingsClosed,
  openApp,
  openExample,
  pickPreset,
  workspaceBlocks,
} from './app-page';
import {
  countBackdropPixels,
  countDrawnPixels,
  openTestProject,
  readRecording,
  recordSoundAndDrawing,
} from './stage-page';

const PHONE = { width: 390, height: 844 };

async function expectDialogsClosed(page: Page): Promise<void> {
  await expect(page.getByRole('dialog', { name: 'Examples' })).toHaveCount(0);
  await expectSettingsClosed(page);
}

test('picking an example opens it as a new project and closes Examples and Settings', async ({
  page,
}) => {
  await openApp(page);

  await openExample(page, 'Frere Jacques');

  await expectDialogsClosed(page);
});

test.describe('on a phone', () => {
  test.use({ viewport: PHONE, hasTouch: true });

  test('picking an example closes Examples and Settings there too', async ({ page }) => {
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

  await chooseProjectAction(page, 'Examples…');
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

type Box = { x: number; y: number; width: number; height: number };

function overlaps(first: Box, second: Box): boolean {
  const across =
    Math.min(first.x + first.width, second.x + second.width) - Math.max(first.x, second.x);
  const down =
    Math.min(first.y + first.height, second.y + second.height) - Math.max(first.y, second.y);
  return across > 0 && down > 0;
}

// Each stack's box on the page, around the blocks drawn in it. Blocks far off screen are not drawn.
function readStackBoxes(page: Page): Promise<Box[]> {
  return page.locator('.rbs-stack').evaluateAll((stacks) =>
    stacks.flatMap((stack) => {
      const rects = [...stack.querySelectorAll('.rbs-block')].map((block) =>
        block.getBoundingClientRect(),
      );
      if (rects.length === 0) return [];
      const left = Math.min(...rects.map((rect) => rect.left));
      const top = Math.min(...rects.map((rect) => rect.top));
      const right = Math.max(...rects.map((rect) => rect.right));
      const bottom = Math.max(...rects.map((rect) => rect.bottom));
      return [{ x: left, y: top, width: right - left, height: bottom - top }];
    }),
  );
}

test.describe('in a wide window', () => {
  test.use({ viewport: WIDE_WINDOW });

  for (const title of CROWDED_EXAMPLES) {
    test(`${title} opens with its stacks apart and clear of the stage`, async ({ page }) => {
      await openApp(page);
      await pickPreset(page, 'Studio');

      await openExample(page, title);

      const stage = await page.locator('#rbs-stage').boundingBox();
      if (stage === null) throw new Error('The stage window is not shown');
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
