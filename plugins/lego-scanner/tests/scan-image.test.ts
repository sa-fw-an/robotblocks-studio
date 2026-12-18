import { expect, test } from 'vitest';
import { drawScan } from '../scan-image';
import type { ScanCanvas, ScanLook } from '../scan-image';

// Colour names stand for the theme's colours, so each fill says which one it used.
const LOOK: ScanLook = {
  background: 'paper',
  text: 'ink',
  line: 'rule',
  on: 'accent',
  font: 'serif',
};

// A canvas that writes down what is drawn on it, each fill with the colour it was filled in.
function recordingCanvas() {
  const drawn: string[] = [];
  const canvas: ScanCanvas = {
    fillStyle: '',
    strokeStyle: '',
    globalAlpha: 1,
    font: '',
    textAlign: 'start',
    textBaseline: 'alphabetic',
    fillRect(left, top, width, height) {
      const color = typeof this.fillStyle === 'string' ? this.fillStyle : 'pattern';
      drawn.push(`fill ${color} ${[left, top, width, height].join(',')}`);
    },
    strokeRect() {
      drawn.push('cell');
    },
    fillText(words) {
      drawn.push(`name ${words}`);
    },
    drawImage() {
      drawn.push('picture');
    },
  };
  return { canvas, drawn };
}

test('the PNG shows each row name and each cell, with the on cells filled in the accent', () => {
  const { canvas, drawn } = recordingCanvas();
  const cells = [
    [true, false],
    [false, false],
  ];

  drawScan(canvas, { cells, rowNames: ['sol 4', 'do 4'], picture: undefined }, LOOK, undefined);

  expect(drawn.filter((each) => each.startsWith('name'))).toEqual(['name sol 4', 'name do 4']);
  expect(drawn.filter((each) => each === 'cell')).toHaveLength(4);
  expect(drawn.filter((each) => each.startsWith('fill accent'))).toEqual([
    'fill accent 108,0,400,40',
  ]);
  expect(drawn[0]).toBe('fill paper 0,0,908,80');
});

test('with a picture, the PNG draws it under the grid at the shape of the picture', () => {
  const { canvas, drawn } = recordingCanvas();
  const picture = { width: 4, height: 2, data: new Uint8ClampedArray(32) };
  const under = {} as CanvasImageSource; // drawImage is a fake: any picture will do.

  drawScan(canvas, { cells: [[false]], rowNames: ['do 4'], picture }, LOOK, under);

  expect(drawn.slice(0, 2)).toEqual(['fill paper 0,0,908,400', 'picture']);
});
