import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp } from './app-page';
import { exportFromProjectMenu } from './project-menu-page';
import { chooseTheme, turnOnPlugins } from './settings-page';
import { openTestProject } from './stage-page';

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47];

// Picks one file type under Export… in the project menu and gives back the downloaded file.
async function exportAs(page: Page, label: string): Promise<{ name: string; bytes: Buffer }> {
  const download = await exportFromProjectMenu(page, label);
  return { name: download.suggestedFilename(), bytes: readFileSync(await download.path()) };
}

// The red channel of a few pixels of a PNG, read by the browser; the picture is one pixel per stage unit.
async function redAt(page: Page, png: Buffer, points: [number, number][]): Promise<number[]> {
  return page.evaluate(
    async ({ base64, points }) => {
      const picture = await fetch(`data:image/png;base64,${base64}`).then((reply) => reply.blob());
      const bitmap = await createImageBitmap(picture);
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext('2d');
      context?.drawImage(bitmap, 0, 0);
      return points.map(([x, y]) => context?.getImageData(x, y, 1, 1).data[0] ?? -1);
    },
    { base64: png.toString('base64'), points },
  );
}

test('the PNG export includes a staff grid, as the stage shows it', async ({ page }) => {
  await openApp(page);
  await turnOnPlugins(page, ['Stage', 'Sound', 'Music', 'PNG export']);
  await openTestProject(page, 'grand-staff.json');

  const png = await exportAs(page, 'Stage picture (PNG)');

  // C4 is at the middle; the treble staff's bottom line, E4, is 25 units up, at pixel row 425.
  // Sample left of centre: the turtle stands at home, in the middle, from the start.
  const [onLine = 0, betweenLines = 0] = await redAt(page, png.bytes, [
    [300, 425],
    [300, 437],
  ]);
  expect(onLine).toBeLessThan(100);
  expect(betweenLines).toBeGreaterThan(200);
});

test('the stage and the blocks export as pictures, the stage in the project colours in every theme', async ({
  page,
}) => {
  await openApp(page);
  await turnOnPlugins(page, ['Stage', 'Turtle', 'PNG export', 'SVG export', 'Blocks picture']);
  await openTestProject(page, 'two-squares.json');
  const png = await exportAs(page, 'Stage picture (PNG)');
  const svg = await exportAs(page, 'Stage drawing (SVG)');
  const blocksPng = await exportAs(page, 'Picture of the blocks (PNG)');
  const blocksSvg = await exportAs(page, 'Picture of the blocks (SVG)');

  expect([png.name, blocksPng.name]).toEqual(['Two squares.png', 'Two squares.png']);
  expect([svg.name, blocksSvg.name]).toEqual(['Two squares.svg', 'Two squares.svg']);
  expect([...png.bytes.subarray(0, PNG_SIGNATURE.length)]).toEqual(PNG_SIGNATURE);
  expect([...blocksPng.bytes.subarray(0, PNG_SIGNATURE.length)]).toEqual(PNG_SIGNATURE);
  expect(svg.bytes.toString('utf8')).toContain('<polyline');
  expect(blocksSvg.bytes.toString('utf8')).toContain('<svg');

  await chooseTheme(page, 'Dark');
  expect((await exportAs(page, 'Stage picture (PNG)')).bytes).toEqual(png.bytes);
  expect((await exportAs(page, 'Stage drawing (SVG)')).bytes).toEqual(svg.bytes);
});

test('the web page exports from Export… in the project menu and opens on its own with a Play button', async ({
  page,
  context,
}) => {
  await openApp(page);
  await turnOnPlugins(page, ['Stage', 'Turtle', 'Web page']);
  await openTestProject(page, 'two-squares.json');

  const html = await exportAs(page, 'Web page that plays it (HTML)');

  expect(html.name).toBe('Two squares.html');
  expect(html.bytes.toString('utf8')).toContain('id="rbs-project"');
  const player = await context.newPage();
  await player.setContent(html.bytes.toString('utf8'));
  await expect(player.getByRole('button', { name: 'Play' })).toBeVisible();
});
