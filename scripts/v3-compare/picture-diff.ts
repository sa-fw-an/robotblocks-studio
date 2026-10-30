import type { Page } from '@playwright/test';

/** How far apart two drawings are, as shares of everything either app drew, 0 to 1. */
export type PictureDiff = {
  v3Ink: number;
  oursInk: number;
  // Drawn by one app only.
  shapeShare: number;
  // Drawn by v3 only: when this is near 0, ours drew everything v3 did, and maybe more.
  v3OnlyShare: number;
  // Drawn by both, in clearly different colours.
  colorShare: number;
  // v3 on the left, ours on the right, at half size, as a PNG data URL.
  sideBySide: string;
};

type Pictures = { v3Png: string; oursSvg: string };
// Both pictures shrunk to a quarter, as base64 text of their red, green, blue and alpha bytes.
type Painted = { v3Pixels: string; ourPixels: string; sideBySide: string };

// A pixel this far from white counts as drawn; two drawn pixels this far apart are different colours.
const INK_DISTANCE = 25;
const DIFFERENT_DISTANCE = 80;
const WHITE = 255;
const SMALL_WIDTH = 300;

// Runs in a blank page. Shrinking to a quarter blurs away a pixel or two of offset and the different
// ways the two apps smooth their lines.
async function paintInPage({ v3Png, oursSvg }: Pictures): Promise<Painted> {
  const load = async (source: string) => {
    const image = new Image();
    image.src = source;
    await image.decode();
    return image;
  };
  const v3 = await load(v3Png);
  const ours = await load(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(oursSvg)}`);
  const canvasOf = (width: number, height: number) => {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [width, height];
    const context = canvas.getContext('2d');
    if (context === null) throw new Error('No 2D canvas');
    return { canvas, context };
  };
  const pixelsOf = (image: HTMLImageElement) => {
    const { context } = canvasOf(300, 225);
    context.drawImage(image, 0, 0, 300, 225);
    let text = '';
    for (const byte of context.getImageData(0, 0, 300, 225).data) text += String.fromCharCode(byte);
    return btoa(text);
  };
  const { canvas, context } = canvasOf(1200, 450);
  context.drawImage(v3, 0, 0, 600, 450);
  context.drawImage(ours, 600, 0, 600, 450);
  context.fillStyle = 'black';
  context.fillRect(599, 0, 2, 450);
  context.font = '20px sans-serif';
  context.fillText('v3', 10, 24);
  context.fillText('ours', 610, 24);
  return { v3Pixels: pixelsOf(v3), ourPixels: pixelsOf(ours), sideBySide: canvas.toDataURL() };
}

function distance(first: Uint8Array, second: Uint8Array | undefined, at: number): number {
  const channel = (offset: number) =>
    (first[at + offset] ?? 0) - (second === undefined ? WHITE : (second[at + offset] ?? 0));
  return Math.hypot(channel(0), channel(1), channel(2));
}

// Which pixels of the shrunk picture are drawn on.
function inkOf(pixels: Uint8Array): boolean[] {
  const ink: boolean[] = [];
  for (let at = 0; at < pixels.length; at += 4)
    ink.push(distance(pixels, undefined, at) > INK_DISTANCE);
  return ink;
}

// A drawn pixel with drawing on it or next to it in the other picture is the same shape: a thin line
// may land one pixel over in the other app.
function isNearInk(ink: boolean[], index: number): boolean {
  for (const row of [-SMALL_WIDTH, 0, SMALL_WIDTH]) {
    for (const column of [-1, 0, 1]) if (ink[index + row + column] === true) return true;
  }
  return false;
}

function countPixels(v3: Uint8Array, ours: Uint8Array) {
  const [v3Ink, ourInk] = [inkOf(v3), inkOf(ours)];
  const counts = { v3Ink: 0, oursInk: 0, union: 0, oneOnly: 0, v3Only: 0, recolored: 0 };
  v3Ink.forEach((isV3Ink, index) => {
    const isOurInk = ourInk[index] === true;
    const isV3Only = isV3Ink && !isNearInk(ourInk, index);
    const isOurOnly = isOurInk && !isNearInk(v3Ink, index);
    counts.v3Ink += Number(isV3Ink);
    counts.oursInk += Number(isOurInk);
    counts.union += Number(isV3Ink || isOurInk);
    counts.oneOnly += Number(isV3Only || isOurOnly);
    counts.v3Only += Number(isV3Only);
    const isBoth = isV3Ink && isOurInk;
    counts.recolored += Number(isBoth && distance(v3, ours, index * 4) > DIFFERENT_DISTANCE);
  });
  return counts;
}

/** Compares v3's canvas with our drawing, painted in a blank page of the browser. */
export async function diffPictures(page: Page, pictures: Pictures): Promise<PictureDiff> {
  await page.goto('about:blank');
  const painted = await page.evaluate(paintInPage, pictures);
  const counts = countPixels(
    new Uint8Array(Buffer.from(painted.v3Pixels, 'base64')),
    new Uint8Array(Buffer.from(painted.ourPixels, 'base64')),
  );
  const shareOf = (count: number) => (counts.union === 0 ? 0 : count / counts.union);
  return {
    v3Ink: counts.v3Ink,
    oursInk: counts.oursInk,
    shapeShare: shareOf(counts.oneOnly),
    v3OnlyShare: shareOf(counts.v3Only),
    colorShare: shareOf(counts.recolored),
    sideBySide: painted.sideBySide,
  };
}
