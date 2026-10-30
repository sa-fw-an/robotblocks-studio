import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { chooseProjectAction, chooseTheme, openApp, openFile } from './app-page';

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47];

function projectFile(name: string) {
  const buffer = readFileSync(new URL(`../tests/projects/${name}`, import.meta.url));
  return { name, mimeType: 'application/json', buffer };
}

// Turns plugins on in the Plugins screen, answering Yes when one needs another turned on too.
async function turnOn(page: Page, titles: string[]): Promise<void> {
  await chooseProjectAction(page, 'Plugins and presets…');
  const screen = page.getByRole('dialog', { name: 'Plugins and presets' });
  for (const title of titles) {
    const pluginSwitch = screen.getByRole('switch', { name: title, exact: true });
    if (await pluginSwitch.isChecked()) continue;
    await pluginSwitch.click();
    const question = page.getByRole('alertdialog');
    if ((await question.count()) > 0)
      await question.getByRole('button', { name: 'Turn on' }).click();
    await expect(pluginSwitch).toBeChecked();
  }
  await screen.getByRole('button', { name: 'Close plugins and presets' }).click();
}

// Picks one file type in Settings › Project › Export… and gives back the downloaded file.
async function exportAs(page: Page, label: string): Promise<{ name: string; bytes: Buffer }> {
  await chooseProjectAction(page, 'Export…');
  const dialog = page.getByRole('dialog', { name: 'Export' });
  const downloading = page.waitForEvent('download');
  await dialog.getByRole('button', { name: label }).click();
  const download = await downloading;
  await expect(dialog.getByText(`${label} is ready.`)).toBeVisible();
  await dialog.getByRole('button', { name: 'Close Export' }).click();
  return { name: download.suggestedFilename(), bytes: readFileSync(await download.path()) };
}

test('LilyPond, ABC and MusicXML export from the Export… dialog as sheet music of what plays', async ({
  page,
}) => {
  await openApp(page);
  await turnOn(page, [
    'Sound',
    'Music',
    'Drums',
    'LilyPond export',
    'ABC export',
    'MusicXML export',
  ]);
  await openFile(page, projectFile('drums-groove.json'));

  const lilypond = await exportAs(page, 'LilyPond sheet music');
  const abc = await exportAs(page, 'ABC sheet music');
  const musicXml = await exportAs(page, 'MusicXML sheet music');

  expect(lilypond.name).toBe('Drum groove with a melody.ly');
  expect(lilypond.bytes.toString('utf8')).toContain("c'2 g'2 |");
  expect(abc.name).toBe('Drum groove with a melody.abc');
  expect(abc.bytes.toString('utf8')).toContain('C8 G8 | C8 G8 | c4 |]');
  expect(musicXml.name).toBe('Drum groove with a melody.musicxml');
  expect(musicXml.bytes.toString('utf8')).toContain('<score-partwise version="4.0">');
});

test('PNG and SVG export from the Export… dialog as pictures of the stage drawing', async ({
  page,
}) => {
  await openApp(page);
  await turnOn(page, ['Stage', 'Turtle', 'PNG export', 'SVG export']);
  await openFile(page, projectFile('two-squares.json'));

  const png = await exportAs(page, 'Stage picture (PNG)');
  const svg = await exportAs(page, 'Stage drawing (SVG)');

  expect(png.name).toBe('Two squares.png');
  expect([...png.bytes.subarray(0, PNG_SIGNATURE.length)]).toEqual(PNG_SIGNATURE);
  expect(svg.name).toBe('Two squares.svg');
  expect(svg.bytes.toString('utf8')).toContain('<polyline');
});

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
  await turnOn(page, ['Stage', 'Sound', 'Music', 'PNG export']);
  await openFile(page, projectFile('grand-staff.json'));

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

test('the stage picture exports in the project colours, the same in Dark as in Light', async ({
  page,
}) => {
  await openApp(page);
  await turnOn(page, ['Stage', 'Turtle', 'PNG export', 'SVG export']);
  await openFile(page, projectFile('two-squares.json'));
  const lightPng = await exportAs(page, 'Stage picture (PNG)');
  const lightSvg = await exportAs(page, 'Stage drawing (SVG)');

  await chooseTheme(page, 'Dark');

  expect((await exportAs(page, 'Stage picture (PNG)')).bytes).toEqual(lightPng.bytes);
  expect((await exportAs(page, 'Stage drawing (SVG)')).bytes).toEqual(lightSvg.bytes);
});

test('the blocks picture exports from the Export… dialog as SVG and PNG', async ({ page }) => {
  await openApp(page);
  await turnOn(page, ['Stage', 'Turtle', 'Blocks picture']);
  await openFile(page, projectFile('two-squares.json'));

  const svg = await exportAs(page, 'Picture of the blocks (SVG)');
  const png = await exportAs(page, 'Picture of the blocks (PNG)');

  expect(svg.name).toBe('Two squares.svg');
  expect(svg.bytes.toString('utf8')).toContain('<svg');
  expect(png.name).toBe('Two squares.png');
  expect([...png.bytes.subarray(0, PNG_SIGNATURE.length)]).toEqual(PNG_SIGNATURE);
});

test('the web page exports from the Export… dialog and opens on its own with a Play button', async ({
  page,
  context,
}) => {
  await openApp(page);
  await turnOn(page, ['Stage', 'Turtle', 'Web page']);
  await openFile(page, projectFile('two-squares.json'));

  const html = await exportAs(page, 'Web page that plays it (HTML)');

  expect(html.name).toBe('Two squares.html');
  expect(html.bytes.toString('utf8')).toContain('id="rbs-project"');
  const player = await context.newPage();
  await player.setContent(html.bytes.toString('utf8'));
  await expect(player.getByRole('button', { name: 'Play' })).toBeVisible();
});
