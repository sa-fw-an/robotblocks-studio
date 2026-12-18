import { downloadFile } from '@rbs/plugin-api';
import type { Cells } from './grid-notes';
import type { Picture } from './scan-picture';

/** What the PNG of a scan shows: the grid's cells, each row's name, and the picture under them as the board shows it. */
export type ScanDrawing = {
  cells: Cells;
  rowNames: readonly string[];
  picture: Picture | undefined;
};

/** The theme's colours and font the PNG is drawn in. */
export type ScanLook = { background: string; text: string; line: string; on: string; font: string };

/** The parts of a canvas the drawing uses, so a test can hand in a fake. */
export type ScanCanvas = Pick<
  CanvasRenderingContext2D,
  | 'fillStyle'
  | 'strokeStyle'
  | 'globalAlpha'
  | 'font'
  | 'textAlign'
  | 'textBaseline'
  | 'fillRect'
  | 'strokeRect'
  | 'fillText'
  | 'drawImage'
>;

const NAMES_WIDTH = 96;
const GAP = 12;
const BOARD_WIDTH = 800;
const EMPTY_ROW_HEIGHT = 40;
// The same see-through accent as an on cell on screen, so the picture still shows through it.
const ON_OPACITY = 0.55;
const FONT_SIZE = '16px';
const PNG_TYPE = 'image/png';

/** How big the PNG is: the names, then a board as wide as the board area and as tall as the picture's shape. */
function scanSize({ cells, picture }: ScanDrawing): { width: number; height: number } {
  const height =
    picture === undefined
      ? cells.length * EMPTY_ROW_HEIGHT
      : Math.round((BOARD_WIDTH * picture.height) / picture.width);
  return { width: NAMES_WIDTH + GAP + BOARD_WIDTH, height };
}

type Row = { cells: readonly boolean[]; name: string; top: number; height: number };

function drawRow(canvas: ScanCanvas, row: Row, look: ScanLook): void {
  canvas.fillStyle = look.text;
  canvas.fillText(row.name, NAMES_WIDTH, row.top + row.height / 2);
  const width = BOARD_WIDTH / Math.max(1, row.cells.length);
  row.cells.forEach((isOn, column) => {
    const left = NAMES_WIDTH + GAP + column * width;
    if (isOn) {
      canvas.globalAlpha = ON_OPACITY;
      canvas.fillStyle = look.on;
      canvas.fillRect(left, row.top, width, row.height);
      canvas.globalAlpha = 1;
    }
    canvas.strokeRect(left, row.top, width, row.height);
  });
}

/** Draws the scan: the background, the picture under the board, then each row's name and cells, on cells in the accent. */
export function drawScan(
  canvas: ScanCanvas,
  drawing: ScanDrawing,
  look: ScanLook,
  under: CanvasImageSource | undefined,
): void {
  const size = scanSize(drawing);
  canvas.fillStyle = look.background;
  canvas.fillRect(0, 0, size.width, size.height);
  if (under !== undefined) canvas.drawImage(under, NAMES_WIDTH + GAP, 0, BOARD_WIDTH, size.height);
  canvas.font = `${FONT_SIZE} ${look.font}`;
  canvas.textAlign = 'right';
  canvas.textBaseline = 'middle';
  canvas.strokeStyle = look.line;
  const height = size.height / Math.max(1, drawing.cells.length);
  drawing.cells.forEach((cells, row) => {
    const name = drawing.rowNames[row] ?? '';
    drawRow(canvas, { cells, name, top: row * height, height }, look);
  });
}

// A canvas needs real colours, so the theme's CSS variables are read at draw time.
function readLook(element: Element): ScanLook {
  const style = getComputedStyle(element);
  return {
    background: style.getPropertyValue('--ui-panel'),
    text: style.getPropertyValue('--ui-text'),
    line: style.getPropertyValue('--ui-border'),
    on: style.getPropertyValue('--ui-accent'),
    font: style.fontFamily,
  };
}

function drawingOn(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('This browser cannot draw the PNG');
  return context;
}

// The picture's pixels on a canvas of their own, so they can be drawn bigger under the board.
function pictureCanvas(picture: Picture): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = picture.width;
  canvas.height = picture.height;
  const context = drawingOn(canvas);
  const pixels = context.createImageData(picture.width, picture.height);
  pixels.data.set(picture.data);
  context.putImageData(pixels, 0, 0);
  return canvas;
}

/** Draws the scan in the theme's colours of `element` and hands it to the user as a PNG file. */
export async function downloadScan(drawing: ScanDrawing, element: Element, fileName: string) {
  const size = scanSize(drawing);
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const under = drawing.picture === undefined ? undefined : pictureCanvas(drawing.picture);
  drawScan(drawingOn(canvas), drawing, readLook(element), under);
  const png = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, PNG_TYPE);
  });
  if (png === null) throw new Error('This browser cannot make a PNG');
  downloadFile(fileName, new Uint8Array(await png.arrayBuffer()), PNG_TYPE);
}
