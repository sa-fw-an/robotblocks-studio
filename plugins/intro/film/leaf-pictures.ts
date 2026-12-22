import * as THREE from 'three';
import { LEAF_LIGHT, leafGrey } from '../colors';
import { canvasPen, makeCanvas } from './painted-texture';

const SIZE = 256;
const LEAVES = 95;
const NEEDLES = 46;

const mix = (random: () => number): string =>
  leafGrey(LEAF_LIGHT.dark + random() * (LEAF_LIGHT.bright - LEAF_LIGHT.dark));

// See-through in between, so a card shows only its leaves. Premultiplied colours keep the soft edges from
// going dark when the picture is seen small.
function finish(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.premultiplyAlpha = true;
  texture.anisotropy = 4;
  return texture;
}

/** A spray of broad leaves in shades of grey; each tree gives it its green. */
export function leafSpray(random: () => number): THREE.CanvasTexture {
  const canvas = makeCanvas(SIZE, SIZE);
  const pen = canvasPen(canvas);
  for (let i = 0; i < LEAVES; i++) {
    const angle = random() * Math.PI * 2;
    const out = Math.sqrt(random()) * SIZE * 0.4;
    const length = 11 + random() * 9;
    pen.fillStyle = mix(random);
    pen.beginPath();
    pen.ellipse(
      SIZE / 2 + Math.cos(angle) * out,
      SIZE / 2 + Math.sin(angle) * out,
      length,
      length * 0.52,
      angle + (random() - 0.5) * 1.6,
      0,
      Math.PI * 2,
    );
    pen.fill();
  }
  return finish(canvas);
}

/** A pine branch seen from above, in shades of grey: a stem along the picture with needles on both sides. */
export function needleBranch(random: () => number): THREE.CanvasTexture {
  const canvas = makeCanvas(SIZE, SIZE);
  const pen = canvasPen(canvas);
  pen.lineCap = 'round';
  for (let i = 0; i < NEEDLES; i++) {
    const along = i / NEEDLES;
    const reach = SIZE * 0.46 * (1 - along * 0.85) * (0.75 + random() * 0.25);
    for (const side of [-1, 1]) {
      const startY = SIZE * (1 - along * 0.96);
      pen.strokeStyle = mix(random);
      pen.lineWidth = 9 - 4 * along;
      pen.beginPath();
      pen.moveTo(SIZE / 2, startY);
      pen.lineTo(SIZE / 2 + side * reach, startY - reach * (0.35 + random() * 0.25));
      pen.stroke();
    }
  }
  return finish(canvas);
}

const PINE_LAYERS = 26;

/** A whole pine seen from the side, in shades of grey, for the far forest. */
export function pinePicture(random: () => number): THREE.CanvasTexture {
  const canvas = makeCanvas(SIZE, SIZE * 2);
  const pen = canvasPen(canvas);
  pen.lineCap = 'round';
  for (let layer = PINE_LAYERS; layer > 0; layer--) {
    const down = layer / PINE_LAYERS;
    const top = down * SIZE * 1.85;
    const reach = SIZE * 0.46 * down ** 0.85;
    for (let i = 0; i < 16; i++) {
      const across = (random() * 2 - 1) * reach;
      pen.strokeStyle = mix(random);
      pen.lineWidth = 6 + random() * 6;
      pen.beginPath();
      pen.moveTo(SIZE / 2 + across * 0.35, top - SIZE * 0.06);
      pen.lineTo(SIZE / 2 + across, top + Math.abs(across) * 0.3 + random() * 8);
      pen.stroke();
    }
  }
  return finish(canvas);
}
