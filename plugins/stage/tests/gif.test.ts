import { expect, test } from 'vitest';
import { composeFrames } from '../gif-frames';
import { decodeLzw } from '../gif-lzw';
import { readGif } from '../gif-read';
import { packWithoutClearing, writeGif } from './gif-bytes';
import type { TestGif } from './gif-bytes';

const WHITE: [number, number, number] = [255, 255, 255];
const RED: [number, number, number] = [255, 0, 0];
const BLUE: [number, number, number] = [0, 0, 255];
const BLACK: [number, number, number] = [0, 0, 0];
const COLORS = [WHITE, RED, BLUE, BLACK];
const SEE_THROUGH = [0, 0, 0, 0];

// The 10 by 10 sample from "What's in a GIF" by Matthew Flickinger: its LZW data uses the table and wider codes.
const SAMPLE = new Uint8Array([
  0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x0a, 0x00, 0x0a, 0x00, 0x91, 0x00, 0x00, 0xff, 0xff, 0xff,
  0xff, 0x00, 0x00, 0x00, 0x00, 0xff, 0x00, 0x00, 0x00, 0x21, 0xf9, 0x04, 0x00, 0x00, 0x00, 0x00,
  0x00, 0x2c, 0x00, 0x00, 0x00, 0x00, 0x0a, 0x00, 0x0a, 0x00, 0x00, 0x02, 0x16, 0x8c, 0x2d, 0x99,
  0x87, 0x2a, 0x1c, 0xdc, 0x33, 0xa0, 0x02, 0x75, 0xec, 0x95, 0xfa, 0xa8, 0xde, 0x60, 0x8c, 0x04,
  0x91, 0x4c, 0x01, 0x00, 0x3b,
]);
const SAMPLE_ROWS = [
  '1111122222',
  '1111122222',
  '1111122222',
  '1110000222',
  '1110000222',
  '2220000111',
  '2220000111',
  '2222211111',
  '2222211111',
  '2222211111',
];

// Each pixel's red, green, blue and alpha, from a whole frame.
function pixelsOf(pixels: Uint8ClampedArray): number[][] {
  const colors: number[][] = [];
  for (let at = 0; at < pixels.length; at += 4) colors.push([...pixels.subarray(at, at + 4)]);
  return colors;
}

function framesOf(gif: TestGif): number[][][] {
  const file = readGif(writeGif(gif));
  if (file === undefined) throw new Error('not a GIF');
  return composeFrames(file).map((frame) => pixelsOf(frame.pixels));
}

test('the classic 10 by 10 sample decodes to its pattern of three colors', () => {
  const file = readGif(SAMPLE);

  const indices = [...(file?.images[0]?.indices ?? [])].join('');

  expect(indices).toBe(SAMPLE_ROWS.join(''));
});

test('a two-frame GIF gives each frame with its delay, and its loop count', () => {
  const file = readGif(
    writeGif({
      width: 1,
      height: 1,
      colors: COLORS,
      loopCount: 0,
      images: [
        { width: 1, height: 1, indices: [1], delay: 20 },
        { width: 1, height: 1, indices: [2], delay: 50 },
      ],
    }),
  );
  if (file === undefined) throw new Error('not a GIF');

  const frames = composeFrames(file);

  expect(frames.map((frame) => frame.delay)).toEqual([20, 50]);
  expect(frames.map((frame) => pixelsOf(frame.pixels))).toEqual([
    [[...RED, 255]],
    [[...BLUE, 255]],
  ]);
  expect(file.loopCount).toBe(0);
});

test('the older looping mark, ANIMEXTS1.0, loops a GIF too', () => {
  const image = { width: 1, height: 1, indices: [1] };
  const gif = { width: 1, height: 1, colors: COLORS, loopCount: 3, images: [image, image] };

  expect(readGif(writeGif({ ...gif, loopingApp: 'ANIMEXTS1.0' }))?.loopCount).toBe(3);
  expect(readGif(writeGif({ ...gif, loopingApp: 'SOMEAPP 1.0' }))?.loopCount).toBeUndefined();
});

test('a picture with more codes than the table holds keeps its pixels, however many clear codes start it', () => {
  const indices = Array.from({ length: 6000 }, (_unused, at) => (at * at + (at >> 3)) % 4);

  for (const clearCount of [0, 1, 2]) {
    const data = packWithoutClearing(indices, clearCount);
    expect([...decodeLzw(data, 2, indices.length)]).toEqual(indices);
  }
});

test('a transparent pixel shows what the frame before left there', () => {
  const frames = framesOf({
    width: 2,
    height: 2,
    colors: COLORS,
    images: [
      { width: 2, height: 2, indices: [1, 1, 1, 1] },
      { width: 2, height: 2, indices: [3, 2, 3, 3], transparentIndex: 3 },
    ],
  });

  expect(frames[1]).toEqual([
    [...RED, 255],
    [...BLUE, 255],
    [...RED, 255],
    [...RED, 255],
  ]);
});

test('a frame with nothing under a transparent pixel is see-through there', () => {
  const frames = framesOf({
    width: 1,
    height: 1,
    colors: COLORS,
    images: [{ width: 1, height: 1, indices: [3], transparentIndex: 3 }],
  });

  expect(frames[0]).toEqual([SEE_THROUGH]);
});

test('disposal 2 clears the image to see-through before the next frame', () => {
  const frames = framesOf({
    width: 2,
    height: 1,
    colors: COLORS,
    images: [
      { width: 2, height: 1, indices: [1, 1] },
      { left: 1, width: 1, height: 1, indices: [2], disposal: 2 },
      { width: 1, height: 1, indices: [2] },
    ],
  });

  expect(frames[1]).toEqual([
    [...RED, 255],
    [...BLUE, 255],
  ]);
  expect(frames[2]).toEqual([[...BLUE, 255], SEE_THROUGH]);
});

test('disposal 3 puts back what was there before the image', () => {
  const frames = framesOf({
    width: 1,
    height: 1,
    colors: COLORS,
    images: [
      { width: 1, height: 1, indices: [1] },
      { width: 1, height: 1, indices: [2], disposal: 3 },
      { width: 1, height: 1, indices: [3], transparentIndex: 3 },
    ],
  });

  expect(frames.map((frame) => frame[0])).toEqual([
    [...RED, 255],
    [...BLUE, 255],
    [...RED, 255],
  ]);
});

test('an interlaced image comes out with its rows in order', () => {
  const rows = [0, 1, 2, 3, 0, 1, 2, 3];
  const stored = [0, 4, 2, 6, 1, 3, 5, 7].map((row) => rows[row] ?? 0);

  const file = readGif(
    writeGif({
      width: 1,
      height: 8,
      colors: COLORS,
      images: [{ width: 1, height: 8, indices: stored, isInterlaced: true }],
    }),
  );

  expect([...(file?.images[0]?.indices ?? [])]).toEqual(rows);
});

test('bytes that are not a GIF give no GIF', () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  expect(readGif(png)).toBeUndefined();
});

test('a GIF cut short inside an image throws, so the browser loads it instead', () => {
  const whole = writeGif({
    width: 1,
    height: 1,
    colors: COLORS,
    images: [{ width: 1, height: 1, indices: [1] }],
  });

  expect(() => readGif(whole.subarray(0, whole.length - 6))).toThrow('The GIF file ends too soon');
});

test('a GIF that claims codes wider than a color index throws, before it fills the memory', () => {
  expect(() => decodeLzw(new Uint8Array([1, 2, 3]), 12, 10)).toThrow('wrong code size');
});

test('a tiny GIF that claims billions of pixels throws, so the browser loads it instead', () => {
  const huge = writeGif({
    width: 65_535,
    height: 65_535,
    colors: COLORS,
    images: [{ width: 1, height: 1, indices: [1] }],
  });

  expect(() => readGif(huge)).toThrow('too many pixels');
});
