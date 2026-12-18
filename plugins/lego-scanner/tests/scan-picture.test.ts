import { expect, test } from 'vitest';
import type { Rgb } from '../brick-colors';
import { colorFamily } from '../brick-colors';
import { cellFamily, scanPicture } from '../scan-picture';
import type { Picture } from '../scan-picture';
import { keepZoomInRange, zoomPicture } from '../zoom-picture';

const GREEN_PLATE: Rgb = { red: 40, green: 150, blue: 60 };
const RED_BRICK: Rgb = { red: 200, green: 30, blue: 30 };
const YELLOW_BRICK: Rgb = { red: 240, green: 210, blue: 20 };
const WHITE_PAPER: Rgb = { red: 245, green: 245, blue: 240 };
// Each cell of a test picture is this many pixels square.
const CELL_SIZE = 4;

// A picture painted cell by cell, each cell one colour.
function paint(colors: Rgb[][]): Picture {
  const height = colors.length * CELL_SIZE;
  const width = (colors[0]?.length ?? 0) * CELL_SIZE;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const color = colors[Math.floor(y / CELL_SIZE)]?.[Math.floor(x / CELL_SIZE)] ?? WHITE_PAPER;
      data.set([color.red, color.green, color.blue, 255], (y * width + x) * 4);
    }
  }
  return { width, height, data };
}

test('bricks on a green base plate are on, and the plate is off', () => {
  const picture = paint([
    [GREEN_PLATE, RED_BRICK, GREEN_PLATE],
    [YELLOW_BRICK, GREEN_PLATE, GREEN_PLATE],
  ]);

  expect(scanPicture(picture, { rows: 2, columns: 3 })).toEqual([
    [false, true, false],
    [true, false, false],
  ]);
});

test('on white paper the white is the background, whatever colour the bricks are', () => {
  const picture = paint([
    [WHITE_PAPER, WHITE_PAPER, GREEN_PLATE],
    [WHITE_PAPER, RED_BRICK, WHITE_PAPER],
  ]);

  expect(scanPicture(picture, { rows: 2, columns: 3 })).toEqual([
    [false, false, true],
    [false, true, false],
  ]);
});

test('a cell is read by its average colour, so a few odd pixels do not make a brick', () => {
  const picture = paint([[WHITE_PAPER, WHITE_PAPER]]);
  picture.data.set([200, 30, 30, 255], 0);

  expect(scanPicture(picture, { rows: 1, columns: 2 })).toEqual([[false, false]]);
});

test('the grid can cut the picture into more cells than it was painted with', () => {
  const picture = paint([[RED_BRICK, WHITE_PAPER, WHITE_PAPER, WHITE_PAPER]]);

  expect(scanPicture(picture, { rows: 1, columns: 8 })).toEqual([
    [true, true, false, false, false, false, false, false],
  ]);
});

test('two shades of one colour are one family, and greys go by how light they are', () => {
  expect(colorFamily({ red: 200, green: 30, blue: 30 })).toBe('red');
  expect(colorFamily({ red: 120, green: 10, blue: 20 })).toBe('red');
  expect(colorFamily({ red: 30, green: 60, blue: 200 })).toBe('blue');
  expect(colorFamily({ red: 250, green: 250, blue: 250 })).toBe('white');
  expect(colorFamily({ red: 250, green: 240, blue: 225 })).toBe('white');
  expect(colorFamily({ red: 128, green: 128, blue: 130 })).toBe('grey');
  expect(colorFamily({ red: 10, green: 10, blue: 10 })).toBe('black');
});

test('a background picked with the eye dropper wins over the colour most cells have', () => {
  const picture = paint([
    [WHITE_PAPER, WHITE_PAPER, GREEN_PLATE],
    [WHITE_PAPER, RED_BRICK, WHITE_PAPER],
  ]);
  const size = { rows: 2, columns: 3 };

  expect(scanPicture(picture, size, cellFamily(picture, size, 0, 2))).toEqual([
    [true, true, false],
    [true, true, true],
  ]);
});

test('zoomed in to 200%, the grid reads the middle of the picture', () => {
  const picture = paint([[GREEN_PLATE, RED_BRICK, GREEN_PLATE, GREEN_PLATE]]);

  expect(scanPicture(zoomPicture(picture, 200), { rows: 1, columns: 4 }, 'green')).toEqual([
    [true, true, false, false],
  ]);
});

test('zoomed out to 50%, the edges hold no picture, so no brick is read there', () => {
  const picture = paint([[RED_BRICK, RED_BRICK, RED_BRICK, RED_BRICK]]);

  expect(scanPicture(zoomPicture(picture, 50), { rows: 1, columns: 4 }, 'green')).toEqual([
    [false, true, true, false],
  ]);
});

test('the zoom stays between 10% and 300%', () => {
  expect([keepZoomInRange(5), keepZoomInRange(150), keepZoomInRange(400)]).toEqual([10, 150, 300]);
});
