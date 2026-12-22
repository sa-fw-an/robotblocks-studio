import * as THREE from 'three';
import { DRAW_AT, DRAW_SECONDS, FILL_SECONDS, LOGO_AT, WAKE_AT } from '../film-times';
import { clamp01, easeInOut, easeOut, progress } from './easing';
import { groundHeight, TURTLE_HILL } from './land';
import { listOutlines, makeSkyLine, showSkyLine } from './logo-drawing';
import type { SkyLine } from './logo-drawing';
import { poseTurtle } from './turtle-model';
import type { TurtleModel } from './turtle-model';

const TURTLE_LEAN = 0.24;
const TAIL_TO_CENTER = 1.7;
const KEY_OFFSET = new THREE.Vector3(-2.5, 3, 4.5);
const KEY_STRENGTH = 45;
const PATH_MEASURES = 6000;
// The part of the walk, at each end, spent speeding up or slowing down.
const WALK_EASE = 0.06;
// The drawing done, the turtle comes forward, out of the way of the solid logo, and glides down to its hill.
const HOME_AT = DRAW_AT + DRAW_SECONDS - 0.1;
const HOME_SECONDS = 3;

const onGround = (x: number, depth: number, lift = 0) =>
  new THREE.Vector3(x, groundHeight({ x, z: depth }) + lift, depth);

// Along its hill, then up into the sky.
function wayUp(): THREE.Vector3[] {
  const { x: hillX, z: hillZ } = TURTLE_HILL;
  return [
    onGround(hillX, hillZ),
    onGround(hillX - 1.5, hillZ),
    onGround(hillX - 3, hillZ - 1, 0.2),
    new THREE.Vector3(11.2, 4.8, 2),
    new THREE.Vector3(9.8, 7.2, -2.5),
  ];
}

/** The turtle's walk: along its hill, up into the sky, then round every line of the logo. */
export type Walk = { path: THREE.CatmullRomCurve3; lines: SkyLine[] };

/** Plans the walk and makes the line it leaves for each part of the logo. */
export function makeWalk(): Walk {
  const lead = wayUp();
  const outlines = listOutlines(lead[lead.length - 1] ?? new THREE.Vector3());
  const points = [...lead, ...outlines.flatMap((outline) => outline.points)];
  const path = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.12);
  // Measure the path finely, so the turtle keeps an even speed instead of jumping a little at every measure.
  path.arcLengthDivisions = PATH_MEASURES;
  const lengths = path.getLengths();
  const whole = lengths[PATH_MEASURES] ?? 1;
  const alongAt = (point: number) =>
    (lengths[Math.round((point / (points.length - 1)) * PATH_MEASURES)] ?? 0) / whole;
  let first = lead.length;
  const lines = outlines.map((outline) => {
    const last = first + outline.points.length - 1;
    const line = makeSkyLine(outline, alongAt(first), alongAt(last));
    first = last + 1;
    return line;
  });
  return { path, lines };
}

/** How far along its walk the turtle is at a moment, 0 to 1. It speeds up over the first part of the
    walk and slows down over the last, at an even pace in between. */
export function walkAt(seconds: number): number {
  const time = progress(seconds, DRAW_AT, DRAW_SECONDS);
  const topSpeed = 1 / (1 - WALK_EASE);
  if (time < WALK_EASE) return (topSpeed * time * time) / (2 * WALK_EASE);
  if (time > 1 - WALK_EASE) return 1 - (topSpeed * (1 - time) ** 2) / (2 * WALK_EASE);
  return topSpeed * (time - WALK_EASE / 2);
}

/** What the walk moves: the turtle on its path, the lines it draws, and the warm light that stays with it. */
export type WalkingTurtle = Walk & {
  wayHome: THREE.CatmullRomCurve3;
  model: TurtleModel;
  key: THREE.PointLight;
};

/** The way home from the end of the drawing: a wide, gentle curve down to the hill. */
export function makeWayHome(from: THREE.Vector3): THREE.CatmullRomCurve3 {
  const { x, z: depth } = TURTLE_HILL;
  return new THREE.CatmullRomCurve3([
    from,
    from.clone().add(new THREE.Vector3(2, 1, 6)),
    new THREE.Vector3(26, 10, 4),
    new THREE.Vector3(21, 5.5, 7),
    onGround(x, depth),
  ]);
}

// On the ground the turtle stands upright; in the sky it lies flat against the drawing, its tail on the pen tip.
function turnTurtle(turtle: THREE.Group, position: THREE.Vector3, forward: THREE.Vector3): number {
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
  turtle.quaternion.setFromRotationMatrix(facing).multiply(lean);
  return lift;
}

// Each line is drawn as the turtle passes, and fades once the solid part of the logo has taken its place.
function updateLines(lines: SkyLine[], along: number, seconds: number): void {
  for (const item of lines) {
    showSkyLine(item, along);
    const solid = progress(seconds, LOGO_AT[item.part], FILL_SECONDS);
    item.line.material.opacity = 1 - solid;
    item.line.visible = along > item.from && solid < 1;
  }
}

/** Puts the turtle where it is at a moment, wakes it, and draws the logo's lines up to it. */
export function placeTurtle(walk: WalkingTurtle, seconds: number): void {
  const along = walkAt(seconds);
  const home = easeInOut(progress(seconds, HOME_AT, HOME_SECONDS));
  const [path, spot] = home > 0 ? [walk.wayHome, home] : [walk.path, along];
  const { turtle } = walk.model;
  const position = path.getPointAt(spot);
  const forward = path.getTangentAt(spot).normalize();
  const lift = turnTurtle(turtle, position, forward);
  turtle.position.copy(position).addScaledVector(forward, TAIL_TO_CENTER * lift);
  const isMoving = along > 0 && home < 1;
  poseTurtle(walk.model, easeOut(progress(seconds, WAKE_AT, 0.6)), isMoving, seconds);
  walk.key.position.copy(turtle.position).add(KEY_OFFSET);
  walk.key.intensity = KEY_STRENGTH * easeOut(progress(seconds, WAKE_AT - 1, 1)) * (1 - 0.8 * home);
  updateLines(walk.lines, along, seconds);
}
