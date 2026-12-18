import * as THREE from 'three';

/** A pixel's red, green, blue and see-through amount, each 0 to 255. */
export type Pixel = readonly [number, number, number, number];

/** A canvas's 2D pen. Throws if the browser cannot paint, which the intro treats as "cannot play". */
export function canvasPen(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const pen = canvas.getContext('2d');
  if (pen === null) throw new Error('This browser cannot paint on a canvas');
  return pen;
}

/** A canvas of the given size. */
export function makeCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/** A texture painted one pixel at a time: `pixelAt` gives each pixel's colour from its place. */
export function paintPixels(
  width: number,
  height: number,
  pixelAt: (x: number, y: number) => Pixel,
): THREE.CanvasTexture {
  const canvas = makeCanvas(width, height);
  const pen = canvasPen(canvas);
  const image = pen.createImageData(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) image.data.set(pixelAt(x, y), (y * width + x) * 4);
  }
  pen.putImageData(image, 0, 0);
  return new THREE.CanvasTexture(canvas);
}
