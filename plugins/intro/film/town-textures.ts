import * as THREE from 'three';
import { fbm } from './noise';
import { paintPixels } from './painted-texture';

const SIZE = 128;
const TILE_ROWS = 4;
const TILES_IN_ROW = 5;

function repeating(texture: THREE.CanvasTexture): THREE.CanvasTexture {
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

/** Rows of roof tiles in shades of grey, for a roof's own colour to tint. The rows run up the picture's side,
    because that is how a roof's long faces are mapped. */
export function roofTiles(): THREE.CanvasTexture {
  return repeating(
    paintPixels(SIZE, SIZE, (x, y) => {
      const row = (x / SIZE) * TILE_ROWS;
      const shift = Math.floor(row) % 2 === 0 ? 0 : 0.5;
      const along = (y / SIZE) * TILES_IN_ROW + shift;
      const inRow = row % 1;
      const fromSide = Math.abs((along % 1) - 0.5) * 2;
      const own = 0.82 + 0.18 * fbm(Math.floor(along) * 3.7, Math.floor(row) * 5.1, 2);
      // Each tile is dark where the row above covers it and along its sides.
      const shadow = (0.55 + 0.45 * Math.min(1, inRow * 4)) * (fromSide > 0.9 ? 0.72 : 1);
      const tone = 255 * own * shadow;
      return [tone, tone, tone, 255];
    }),
  );
}

/** Rough wall plaster, a little darker and dirtier near the ground. */
export function plaster(): THREE.CanvasTexture {
  return repeating(
    paintPixels(SIZE, SIZE, (x, y) => {
      const rough = 0.86 + 0.14 * fbm(x / 7, y / 7, 4);
      const dirt = 1 - 0.22 * Math.max(0, y / SIZE - 0.6) * fbm(x / 16 + 3, y / 20, 3) * 4;
      const tone = 255 * rough * dirt;
      return [tone, tone * 0.985, tone * 0.95, 255];
    }),
  );
}
