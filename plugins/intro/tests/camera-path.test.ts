import * as THREE from 'three';
import { expect, test } from 'vitest';
import { cameraAt, fieldOfViewFor } from '../film/camera-path';
import type { Shot } from '../film/camera-path';
import { DRAW_AT, DRAW_SECONDS, FILM_MS, STILL_AT } from '../film-times';
import { groundHeight } from '../film/land';
import { STACK_HEIGHT } from '../film/story-blocks';
import { DRAWING_CENTER, DRAWING_CORNER, turtlePath, walkAt } from '../film/turtle-walk';

const FRAME = 1 / 60;
const WIDE = 1280 / 800;
const PHONE = 412 / 891;
const path = turtlePath();
const turtleAt = (seconds: number) => path.getPointAt(walkAt(seconds));
const frames: Shot[] = Array.from({ length: (FILM_MS / 1000) * 60 }, (_unused, i) =>
  cameraAt(i * FRAME, turtleAt, WIDE),
);

// How much the speed of a point changes from one frame to the next, in units a second, a second.
function biggestSpeedChange(points: THREE.Vector3[]): number {
  let biggest = 0;
  for (let i = 2; i < points.length; i++) {
    const [before, middle, after] = [points[i - 2], points[i - 1], points[i]];
    if (before === undefined || middle === undefined || after === undefined) continue;
    const firstStep = middle.clone().sub(before);
    const change = after.clone().sub(middle).sub(firstStep).length() / FRAME ** 2;
    biggest = Math.max(biggest, change);
  }
  return biggest;
}

test('the camera never jerks: its speed changes only a little from one frame to the next', () => {
  expect(biggestSpeedChange(frames.map((shot) => shot.pos))).toBeLessThan(200);
  expect(biggestSpeedChange(frames.map((shot) => shot.look))).toBeLessThan(200);
});

test('the camera stays clear of the grass', () => {
  const lowest = Math.min(...frames.map(({ pos }) => pos.y - groundHeight({ x: pos.x, z: pos.z })));

  expect(lowest).toBeGreaterThan(1.2);
});

test('the turtle stays in the picture while it draws, on a wide screen and on a phone', () => {
  for (const aspect of [WIDE, PHONE]) {
    const camera = new THREE.PerspectiveCamera(fieldOfViewFor(aspect), aspect, 0.5, 5000);
    for (let seconds = DRAW_AT; seconds <= DRAW_AT + DRAW_SECONDS; seconds += 0.1) {
      const shot = cameraAt(seconds, turtleAt, aspect);
      camera.position.copy(shot.pos);
      camera.lookAt(shot.look);
      camera.updateMatrixWorld();
      const onScreen = turtleAt(seconds).project(camera);

      expect(Math.abs(onScreen.x)).toBeLessThan(1);
      expect(Math.abs(onScreen.y)).toBeLessThan(0.84);
    }
  }
});

test('a tall phone screen widens the view, and a wide screen keeps it', () => {
  expect(fieldOfViewFor(1280 / 800)).toBe(35);
  expect(fieldOfViewFor(412 / 891)).toBeGreaterThan(50);
});

test('the whole drawing fits in the picture, with room round it, while the turtle draws', () => {
  const corners = [DRAWING_CORNER, DRAWING_CENTER.clone().multiplyScalar(2).sub(DRAWING_CORNER)];
  for (const aspect of [WIDE, PHONE]) {
    const camera = new THREE.PerspectiveCamera(fieldOfViewFor(aspect), aspect, 0.5, 5000);
    for (let seconds = DRAW_AT + 2; seconds <= DRAW_AT + DRAW_SECONDS; seconds += 0.1) {
      const shot = cameraAt(seconds, turtleAt, aspect);
      camera.position.copy(shot.pos);
      camera.lookAt(shot.look);
      camera.updateMatrixWorld();
      for (const corner of corners) {
        const onScreen = corner.clone().project(camera);

        expect(Math.abs(onScreen.x)).toBeLessThan(0.95);
        expect(Math.abs(onScreen.y)).toBeLessThan(0.75);
      }
    }
  }
});

test('on a wide screen the block stack shows whole beside the drawing while the turtle draws', () => {
  const ground = groundHeight({ x: 0, z: 0 });
  const stackEnds = [
    new THREE.Vector3(-3, ground + STACK_HEIGHT, 0),
    new THREE.Vector3(3, ground + 0.5, 0),
  ];
  const camera = new THREE.PerspectiveCamera(fieldOfViewFor(WIDE), WIDE, 0.5, 5000);
  for (let seconds = DRAW_AT + 2; seconds <= DRAW_AT + DRAW_SECONDS; seconds += 0.1) {
    const shot = cameraAt(seconds, turtleAt, WIDE);
    camera.position.copy(shot.pos);
    camera.lookAt(shot.look);
    camera.updateMatrixWorld();
    for (const end of stackEnds) {
      const onScreen = end.clone().project(camera);

      expect(Math.abs(onScreen.x)).toBeLessThan(0.95);
      expect(Math.abs(onScreen.y)).toBeLessThan(0.8);
    }
  }
});

test('the whole drawing fits in the last wide shot, on a wide screen, a phone and a square screen', () => {
  const corners = [DRAWING_CORNER, DRAWING_CENTER.clone().multiplyScalar(2).sub(DRAWING_CORNER)];
  for (const aspect of [WIDE, 390 / 844, 390 / 708, PHONE, 1]) {
    const camera = new THREE.PerspectiveCamera(fieldOfViewFor(aspect), aspect, 0.5, 5000);
    for (let seconds = STILL_AT - 0.5; seconds <= FILM_MS / 1000; seconds += 0.1) {
      const shot = cameraAt(seconds, turtleAt, aspect);
      camera.position.copy(shot.pos);
      camera.lookAt(shot.look);
      camera.updateMatrixWorld();
      for (const corner of corners) {
        const onScreen = corner.clone().project(camera);

        expect(Math.abs(onScreen.x)).toBeLessThan(0.92);
        expect(Math.abs(onScreen.y)).toBeLessThan(0.8);
      }
    }
  }
});
