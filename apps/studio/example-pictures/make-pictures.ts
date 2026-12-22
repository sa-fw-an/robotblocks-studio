import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import type * as DrawPicture from './draw-picture.ts';

// Draws the picture on each example's card, by running the example in a real browser.
// Run it again after adding or changing an example: `pnpm --filter @rbs/studio example-pictures [file.json …]`.
const PORT = 5399;
// The browser loads this file from the server.
const DRAW_PICTURE = '/example-pictures/draw-picture.ts';
const examplesFolder = new URL('../examples/', import.meta.url);

function readExampleFiles(): string[] {
  const listText = readFileSync(new URL('examples.json', examplesFolder), 'utf8');
  // A checked boundary: examples.json is a file we write in this shape.
  return (JSON.parse(listText) as { file: string }[]).map(({ file }) => file);
}

const asked = process.argv.slice(2);
const server = await createServer({
  root: new URL('..', import.meta.url).pathname,
  server: { port: PORT, strictPort: true, hmr: false },
});
await server.listen();
const browser = await chromium.launch();
const page = await browser.newPage();
// An empty page on the server's address, so only the drawing runs and not the app.
const emptyPage = `http://localhost:${PORT}/empty`;
await page.route(emptyPage, (route) =>
  route.fulfill({ contentType: 'text/html', body: '<!doctype html><html></html>' }),
);
await page.goto(emptyPage);
for (const file of asked.length > 0 ? asked : readExampleFiles()) {
  const picture = await page.evaluate(
    async ({ modulePath, name }) => {
      const loaded = (await import(modulePath)) as typeof DrawPicture;
      return loaded.drawPicture(name);
    },
    { modulePath: DRAW_PICTURE, name: file },
  );
  const target = new URL(`pictures/${file.replace('.json', '.webp')}`, examplesFolder);
  if (picture === undefined) rmSync(target, { force: true });
  else writeFileSync(target, Uint8Array.from(picture));
  process.stdout.write(`${file} ${picture === undefined ? 'draws and plays nothing' : 'done'}\n`);
}
await browser.close();
await server.close();
