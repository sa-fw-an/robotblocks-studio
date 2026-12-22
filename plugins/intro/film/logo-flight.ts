import * as THREE from 'three';
import { FILL_SECONDS, FLY_AT, FLY_SECONDS, LOGO_AT } from '../film-times';
import { easeInOut, easeOut, progress } from './easing';
import { DRAWING_CORNER, DRAWING_SCALE } from './logo-drawing';
import { LOGO_BOX } from './logo-shape';
import type { Logo } from './logo-shape';
import { LOGO_SIZE, titlePlace } from './title';

// How far in front of its place each part starts, in the logo's units.
const COMES_FROM = 26;

// A part comes forward out of nothing: thin at first, then its full depth.
function fillPart(part: THREE.Object3D, startAt: number, restingAt: number, seconds: number): void {
  const filled = easeOut(progress(seconds, startAt, FILL_SECONDS));
  part.visible = filled > 0;
  part.scale.z = 0.05 + 0.95 * filled;
  part.position.z = restingAt + COMES_FROM * (1 - filled) * (restingAt > 0 ? 1 : 0);
}

const RESTS_AT = { square: 0, start: 11, play: 0, note: 20 };

/** Fills the logo in where the turtle drew it, then flies it to its place in a title `titleWidth` units wide.
    The logo lives in the camera's space, so the last stretch moves with the picture. */
export function updateLogo(
  parts: Logo,
  camera: THREE.PerspectiveCamera,
  titleWidth: number,
  seconds: number,
): void {
  const { logo } = parts;
  logo.visible = seconds >= LOGO_AT.square;
  if (!logo.visible) return;
  for (const name of ['square', 'start', 'play', 'note'] as const)
    fillPart(parts[name], LOGO_AT[name], RESTS_AT[name], seconds);
  camera.updateMatrixWorld();
  const drawnTop = DRAWING_CORNER.clone();
  drawnTop.y += LOGO_BOX * DRAWING_SCALE;
  const from = camera.worldToLocal(drawnTop);
  const facing = camera.quaternion.clone().invert();
  const { corner, unit } = titlePlace(titleWidth, camera);
  const flown = easeInOut(progress(seconds, FLY_AT, FLY_SECONDS));
  logo.position.lerpVectors(from, corner, flown);
  logo.quaternion.slerpQuaternions(facing, new THREE.Quaternion(), flown);
  const size = THREE.MathUtils.lerp(DRAWING_SCALE, (LOGO_SIZE * unit) / LOGO_BOX, flown);
  // The logo is drawn with y down; flip it upright.
  logo.scale.set(size, -size, size);
}
