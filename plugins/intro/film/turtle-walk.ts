import * as THREE from 'three';
import { DRAW_AT, DRAW_SECONDS, TRAIL_COLORS, WAKE_AT } from '../film-times';
import { clamp01, easeOut, progress } from './easing';
import { groundHeight, TURTLE_HILL } from './land';
import { poseTurtle } from './turtle-model';
import type { TurtleModel } from './turtle-model';

const TUBE_SEGMENTS = 1400;
const TUBE_SIDES = 10;
const TUBE_RADIUS = 0.22;
const TURTLE_LEAN = 0.24;
const TAIL_TO_CENTER = 1.7;
const KEY_OFFSET = new THREE.Vector3(-2.5, 3, 4.5);
const KEY_STRENGTH = 60;
const HILBERT_SIZE = 8;
const PATH_MEASURES = 4000;
// The part of the walk, at each end, spent speeding up or slowing down.
const WALK_EASE = 0.06;

/** Where the big drawing hangs in the sky: its corner, and the gap between two of its points. */
const DRAWING = { x: 10, y: 8, z: -4, gap: 1.8 };
/** The drawing's lowest, leftmost corner. */
export const DRAWING_CORNER = new THREE.Vector3(DRAWING.x, DRAWING.y, DRAWING.z);
export const DRAWING_CENTER = new THREE.Vector3(
  DRAWING.x + 3.5 * DRAWING.gap,
  DRAWING.y + 3.5 * DRAWING.gap,
  DRAWING.z,
);

// Hilbert curve point number `index` on an n by n grid: a line that fills the square without crossing itself.
function hilbertPoint(index: number, size: number): [number, number] {
  let x = 0;
  let y = 0;
  let rest = index;
  for (let step = 1; step < size; step *= 2) {
    const right = 1 & (rest / 2);
    const up = 1 & (rest ^ right);
    if (up === 0) {
      if (right === 1) {
        x = step - 1 - x;
        y = step - 1 - y;
      }
      [x, y] = [y, x];
    }
    x += step * right;
    y += step * up;
    rest = Math.floor(rest / 4);
  }
  return [x, y];
}

const onGround = (x: number, depth: number, lift = 0) =>
  new THREE.Vector3(x, groundHeight({ x, z: depth }) + lift, depth);

/** The turtle's walk: along its hill, up into the sky, then a big Hilbert drawing. */
export function turtlePath(): THREE.CatmullRomCurve3 {
  const { x: hillX, z: hillZ } = TURTLE_HILL;
  const lead = [
    onGround(hillX, hillZ),
    onGround(hillX - 1.5, hillZ),
    onGround(hillX - 3, hillZ - 1, 0.2),
    new THREE.Vector3(11.5, 4.6, 2),
    new THREE.Vector3(10.3, 6.6, -2.5),
  ];
  const curve = Array.from({ length: HILBERT_SIZE * HILBERT_SIZE }, (_unused, i) => {
    const [x, y] = hilbertPoint(i, HILBERT_SIZE);
    return new THREE.Vector3(DRAWING.x + x * DRAWING.gap, DRAWING.y + y * DRAWING.gap, DRAWING.z);
  });
  const path = new THREE.CatmullRomCurve3([...lead, ...curve], false, 'catmullrom', 0.12);
  // Measure the path finely, so the turtle keeps an even speed instead of jumping a little at every measure.
  path.arcLengthDivisions = PATH_MEASURES;
  return path;
}

/** The pen's trail along the walk. It changes colour through the families, and the film shows more of it each frame. */
export function makeTrail(path: THREE.Curve<THREE.Vector3>): THREE.Mesh {
  const geometry = new THREE.TubeGeometry(path, TUBE_SEGMENTS, TUBE_RADIUS, TUBE_SIDES, false);
  const palette = TRAIL_COLORS.map((pair) => new THREE.Color(pair.fill));
  const colors: number[] = [];
  for (let i = 0; i <= TUBE_SEGMENTS; i++) {
    const color =
      palette[Math.min(palette.length - 1, Math.floor((i / TUBE_SEGMENTS) * palette.length))];
    for (let side = 0; side <= TUBE_SIDES; side++)
      colors.push(color?.r ?? 0, color?.g ?? 0, color?.b ?? 0);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setDrawRange(0, 0);
  const material = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.45,
    clearcoat: 0.4,
  });
  // A little of its own colour, so the drawing reads at night as well as at dawn.
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor * 0.28;',
    );
  };
  const trail = new THREE.Mesh(geometry, material);
  trail.castShadow = true;
  return trail;
}

/** What the walk moves: the path, the turtle, the trail and the warm light that stays with the turtle. */
export type Walk = {
  path: THREE.CatmullRomCurve3;
  trail: THREE.Mesh;
  model: TurtleModel;
  key: THREE.PointLight;
};

/** How far along its walk the turtle is at a moment, 0 to 1. It speeds up over the first part of the
    walk and slows down over the last, at an even pace in between. */
export function walkAt(seconds: number): number {
  const time = progress(seconds, DRAW_AT, DRAW_SECONDS);
  const topSpeed = 1 / (1 - WALK_EASE);
  if (time < WALK_EASE) return (topSpeed * time * time) / (2 * WALK_EASE);
  if (time > 1 - WALK_EASE) return 1 - (topSpeed * (1 - time) ** 2) / (2 * WALK_EASE);
  return topSpeed * (time - WALK_EASE / 2);
}

// On the ground the turtle stands upright; in the sky it lies flat against the drawing, its tail on the pen tip.
function turnTurtle(walk: Walk, position: THREE.Vector3, forward: THREE.Vector3): number {
  const height = position.y - groundHeight({ x: position.x, z: position.z });
  const lift = clamp01((height - 0.4) / 3);
  const up = new THREE.Vector3(0, 1 - lift, lift).normalize();
  const right = new THREE.Vector3().crossVectors(up, forward).normalize();
  const trueUp = new THREE.Vector3().crossVectors(forward, right);
  // In the sky the turtle leans its nose a little toward the drawing.
  const lean = new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(1, 0, 0),
    TURTLE_LEAN * lift,
  );
  const facing = new THREE.Matrix4().makeBasis(right, trueUp, forward);
  walk.model.turtle.quaternion.setFromRotationMatrix(facing).multiply(lean);
  return lift;
}

/** Puts the turtle where it is at a moment, wakes it, and draws the trail up to it. */
export function placeTurtle(walk: Walk, seconds: number): void {
  const along = walkAt(seconds);
  const position = walk.path.getPointAt(along);
  const forward = walk.path.getTangentAt(along).normalize();
  const lift = turnTurtle(walk, position, forward);
  walk.model.turtle.position.copy(position).addScaledVector(forward, TAIL_TO_CENTER * lift);
  const isWalking = along > 0 && along < 1;
  poseTurtle(walk.model, easeOut(progress(seconds, WAKE_AT, 0.6)), isWalking, seconds);
  walk.key.position.copy(walk.model.turtle.position).add(KEY_OFFSET);
  walk.key.intensity = KEY_STRENGTH * easeOut(progress(seconds, WAKE_AT - 1, 1));
  walk.trail.geometry.setDrawRange(0, Math.floor(along * TUBE_SEGMENTS) * TUBE_SIDES * 6);
}
