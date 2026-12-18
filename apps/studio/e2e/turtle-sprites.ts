import type { Locator, Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { openExample } from './open-project-page';

// A turtle is 40 stage units on a stage 1200 wide; its middle is within this share of the width of its left edge.
const TURTLE_WIDTH_SHARE = 40 / 1200;

/** The stage's top canvas, where the turtles are painted. */
export function spriteCanvas(page: Page): Locator {
  return page.getByRole('img', { name: 'The stage picture' }).locator('canvas').last();
}

/** Opens the Zelda example in Studio, which has every plugin on, so its costume blocks (media) run too. */
export async function openZeldaInStudio(page: Page): Promise<void> {
  await openApp(page);
  await pickPreset(page, 'Studio');
  await openExample(page, 'Zelda');
}

/** The middle of the leftmost turtle, as a share of the sprite canvas's width and height. */
export function leftTurtleShare(page: Page): Promise<{ x: number; y: number }> {
  return spriteCanvas(page).evaluate((canvas: HTMLCanvasElement, share: number) => {
    const pixels = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data;
    const painted: { x: number; y: number }[] = [];
    for (let index = 3; index < (pixels?.length ?? 0); index += 4) {
      if ((pixels?.[index] ?? 0) === 0) continue;
      const spot = (index - 3) / 4;
      painted.push({ x: spot % canvas.width, y: Math.floor(spot / canvas.width) });
    }
    const left = Math.min(...painted.map((spot) => spot.x));
    const turtle = painted.filter((spot) => spot.x <= left + share * canvas.width);
    const x = turtle.reduce((total, spot) => total + spot.x, 0) / turtle.length;
    const y = turtle.reduce((total, spot) => total + spot.y, 0) / turtle.length;
    return { x: x / canvas.width, y: y / canvas.height };
  }, TURTLE_WIDTH_SHARE);
}
