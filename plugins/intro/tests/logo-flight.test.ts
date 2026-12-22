// @vitest-environment happy-dom
import * as THREE from 'three';
import { expect, test } from 'vitest';
import { FLY_AT, FLY_SECONDS, LOGO_AT } from '../film-times';
import { DRAWING_CORNER, DRAWING_SCALE } from '../film/logo-drawing';
import { updateLogo } from '../film/logo-flight';
import { LOGO_BOX, makeLogo } from '../film/logo-shape';
import { LOGO_SIZE, titlePlace } from '../film/title';

const TITLE_WIDTH = 9;

function logoAt(seconds: number) {
  const camera = new THREE.PerspectiveCamera(35, 1.6, 0.5, 5000);
  camera.position.set(12, 10, 60);
  camera.lookAt(12, 12, 0);
  const parts = makeLogo();
  camera.add(parts.logo);
  updateLogo(parts, camera, TITLE_WIDTH, seconds);
  camera.updateMatrixWorld(true);
  return { ...parts, camera };
}

test('the logo stays hidden until the turtle has drawn it', () => {
  expect(logoAt(LOGO_AT.square - 0.1).logo.visible).toBe(false);
  expect(logoAt(LOGO_AT.square + 0.1).logo.visible).toBe(true);
});

test('the solid logo first stands exactly where the turtle drew it', () => {
  const { logo } = logoAt(FLY_AT);
  const lowestLeft = logo.localToWorld(new THREE.Vector3(0, LOGO_BOX, 0));

  expect(lowestLeft.distanceTo(DRAWING_CORNER)).toBeLessThan(0.001);
  expect(logo.scale.x).toBeCloseTo(DRAWING_SCALE);
});

test("the logo lands in its place at the title's left", () => {
  const { logo, camera } = logoAt(FLY_AT + FLY_SECONDS);
  const { corner, unit } = titlePlace(TITLE_WIDTH, camera);

  expect(logo.position.distanceTo(corner)).toBeLessThan(0.001);
  expect(logo.scale.x * LOGO_BOX).toBeCloseTo(LOGO_SIZE * unit);
});
