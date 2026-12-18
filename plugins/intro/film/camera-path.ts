import * as THREE from 'three';
import { DRAW_AT, DRAW_SECONDS } from '../film-times';
import { easeInOut, progress, smoothstep } from './easing';
import { groundHeight, TURTLE_HILL } from './land';
import { DRAWING_CENTER } from './turtle-walk';

type Point = [number, number, number];
/** Where the camera stands and what it looks at. */
export type Shot = { pos: THREE.Vector3; look: THREE.Vector3 };
type ShotKey = { at: number; pos: Point; look: Point };
type TurtleAt = (seconds: number) => THREE.Vector3;

// Sun path as [seconds, elevation in degrees, azimuth in degrees]: it sets, night passes, it rises.
const SUN_KEYS: readonly (readonly number[])[] = [
  [0, 4, 200],
  [9, -1, 204],
  [10.2, -3.5, 204],
  [12, -3.5, 152],
  [13, -1.5, 152],
  [17.5, 6, 152],
  [22, 9, 152],
];
// How bright the picture is, as [seconds, exposure].
const EXPOSURE_KEYS: readonly (readonly number[])[] = [
  [0, 0.64],
  [9, 0.66],
  [12, 0.66],
  [16, 0.58],
  [22, 0.58],
];
const MORNING = { at: 13, length: 6 };

const HILL_TOP = groundHeight(TURTLE_HILL);
// Close to the turtle on its hill, just as it wakes.
const CLOSE_UP: ShotKey = {
  at: 10.6,
  pos: [10.8, HILL_TOP + 2.4, 10.2],
  look: [15.4, HILL_TOP + 0.8, 7],
};
// The camera's path until the turtle wakes: wide on the quiet world, in to the blocks, then to the hill.
const EARLY_SHOTS: readonly ShotKey[] = [
  { at: 0, pos: [-10, 9, 78], look: [2, 6, -30] },
  { at: 2.8, pos: [-4, 6.5, 46], look: [0, 5, -8] },
  { at: 4.3, pos: [8, 3.2, 17], look: [0, 9, 0] },
  { at: 9.0, pos: [-9, 4.2, 25], look: [-0.5, 5, 0] },
  { at: 9.9, pos: [12, HILL_TOP + 4.5, 22], look: [15, HILL_TOP + 1, 6] },
  CLOSE_UP,
];
// The last, wide shot: the whole world, with room on the left for the title.
const FINAL: ShotKey = { at: 19.8, pos: [-5, 7.5, 72], look: [-5, 10.5, 0] };
// A narrow screen sees less across, so the last shot moves right until the drawing fits whole.
const FINAL_NARROW_SHIFT = 14;
const LEAVE_HILL_SECONDS = 2;
const PULL_BACK = { at: 15.6, length: 4.2 };
const DRIFT_SPEED = 0.12;
const CALM_SECONDS = 0.4;
const CALM_SAMPLES = 41;
const STACK_ROOM = 5;
const LEAVE_HILL_AT = DRAW_AT - CALM_SECONDS / 2;
// The field of view, up and down, in degrees. A tall screen widens it so the drawing still fits across.
const FIELD_OF_VIEW = 35;
const NARROWEST_FULL_VIEW = 0.75;

/** A value from keyed [seconds, ...values] rows at a moment, easing between the two rows around it. */
function sample(keys: readonly (readonly number[])[], seconds: number): number[] {
  const next = keys.findIndex(([at = 0]) => at > seconds);
  const first = keys[0] ?? [];
  const last = keys[keys.length - 1] ?? [];
  if (next === -1) return last.slice(1);
  if (next === 0) return first.slice(1);
  const before = keys[next - 1] ?? first;
  const after = keys[next] ?? last;
  const [beforeAt = 0] = before;
  const [afterAt = 0] = after;
  const amount = easeInOut((seconds - beforeAt) / (afterAt - beforeAt));
  return before.slice(1).map((value, i) => value + ((after[i + 1] ?? value) - value) * amount);
}

/** Where the sun is at a moment, and how far into the morning the film is. */
export function sunAt(seconds: number): { elevation: number; azimuth: number; morning: number } {
  const [elevation = 0, azimuth = 0] = sample(SUN_KEYS, seconds);
  return { elevation, azimuth, morning: progress(seconds, MORNING.at, MORNING.length) };
}

/** How bright the picture is at a moment. */
export const exposureAt = (seconds: number): number => sample(EXPOSURE_KEYS, seconds)[0] ?? 1;

const toShot = (key: ShotKey): Shot => ({
  pos: new THREE.Vector3(...key.pos),
  look: new THREE.Vector3(...key.look),
});

function between(from: Shot, to: Shot, amount: number): Shot {
  return {
    pos: from.pos.clone().lerp(to.pos, amount),
    look: from.look.clone().lerp(to.look, amount),
  };
}

// The speed at key `index`: the average of the stretches either side, so the camera glides through keys.
// It is 0 at the ends and where a key is a turning point, so the path never swings past it into the grass.
function speedAt(keys: readonly ShotKey[], index: number, part: 'pos' | 'look'): THREE.Vector3 {
  const before = keys[index - 1];
  const here = keys[index];
  const after = keys[index + 1];
  if (before === undefined || here === undefined || after === undefined) return new THREE.Vector3();
  const speed = here[part].map((value, axis) => {
    const fromBefore = value - (before[part][axis] ?? value);
    const toAfter = (after[part][axis] ?? value) - value;
    if (fromBefore * toAfter <= 0) return 0;
    return (fromBefore + toAfter) / (after.at - before.at);
  });
  return new THREE.Vector3(...speed);
}

// A smooth curve from key `index` to the next one: it leaves and arrives at the speeds above.
function curveBetween(
  keys: readonly ShotKey[],
  index: number,
  part: 'pos' | 'look',
  amount: number,
): THREE.Vector3 {
  const from = keys[index] ?? CLOSE_UP;
  const to = keys[index + 1] ?? from;
  const length = to.at - from.at;
  const squared = amount ** 2;
  const cubed = amount ** 3;
  // The four weights of a cubic Hermite curve: how much of the start, its speed, the end and its speed.
  return new THREE.Vector3(...from[part])
    .multiplyScalar(2 * cubed - 3 * squared + 1)
    .addScaledVector(speedAt(keys, index, part), length * (cubed - 2 * squared + amount))
    .addScaledVector(new THREE.Vector3(...to[part]), 3 * squared - 2 * cubed)
    .addScaledVector(speedAt(keys, index + 1, part), length * (cubed - squared));
}

function keyedShot(seconds: number): Shot {
  const next = EARLY_SHOTS.findIndex((shot) => shot.at > seconds);
  if (next === -1) return toShot(CLOSE_UP);
  const index = Math.max(0, next - 1);
  const from = EARLY_SHOTS[index]?.at ?? 0;
  const amount = progress(seconds, from, (EARLY_SHOTS[next]?.at ?? from) - from);
  return {
    pos: curveBetween(EARLY_SHOTS, index, 'pos', amount),
    look: curveBetween(EARLY_SHOTS, index, 'look', amount),
  };
}

// The turtle's average place over a short stretch around `seconds`, nearest moments counting most. The
// camera follows this, not the turtle, so it does not jerk at every sharp corner of the drawing.
function calmTurtleAt(seconds: number, turtleAt: TurtleAt): THREE.Vector3 {
  const sum = new THREE.Vector3();
  let totalWeight = 0;
  for (let i = 0; i < CALM_SAMPLES; i++) {
    const offset = (i / (CALM_SAMPLES - 1) - 0.5) * CALM_SECONDS;
    const weight = 1 - Math.abs(offset) / CALM_SECONDS;
    sum.addScaledVector(turtleAt(seconds + offset), weight);
    totalWeight += weight;
  }
  return sum.divideScalar(totalWeight);
}

// While the turtle draws, the camera follows it from far enough back that the drawing fits with sky round it.
// It looks below the drawing, and on a wide screen left of it, so the block stack that made it shows whole.
function followTurtle(seconds: number, turtleAt: TurtleAt, aspect: number): Shot {
  const look = DRAWING_CENTER.clone().lerp(calmTurtleAt(seconds, turtleAt), 0.3);
  look.x -= STACK_ROOM * smoothstep(1.1, 1.5, aspect);
  look.y -= STACK_ROOM * 0.8;
  const back = 50 + 6 * progress(seconds, DRAW_AT, DRAW_SECONDS);
  return { pos: look.clone().add(new THREE.Vector3(0, -1.5, back)), look };
}

// As the turtle leaves its hill, the camera keeps its eyes on the turtle while it moves out to follow.
// It starts half a calm stretch early: the calm turtle starts moving then, before the turtle itself.
function leaveHill(seconds: number, turtleAt: TurtleAt, aspect: number): Shot {
  const close = toShot(CLOSE_UP);
  const onHill = calmTurtleAt(LEAVE_HILL_AT, turtleAt);
  close.look.add(calmTurtleAt(seconds, turtleAt).sub(onHill));
  const amount = easeInOut(progress(seconds, DRAW_AT, LEAVE_HILL_SECONDS));
  return between(close, followTurtle(seconds, turtleAt, aspect), amount);
}

// The last wide shot for a picture of this width over height. A wide screen keeps it as it is.
function finalShot(aspect: number): Shot {
  const shot = toShot(FINAL);
  const shift = FINAL_NARROW_SHIFT * (1 - smoothstep(0.6, 1.3, aspect));
  shot.pos.x += shift;
  shot.look.x += shift;
  return shot;
}

/** Where the camera is and what it looks at, for any moment of the film, on a picture of this width over
    height. `turtleAt` says where the turtle is at a moment. */
export function cameraAt(seconds: number, turtleAt: TurtleAt, aspect: number): Shot {
  if (seconds >= PULL_BACK.at) {
    const amount = easeInOut(progress(seconds, PULL_BACK.at, PULL_BACK.length));
    const shot = between(followTurtle(seconds, turtleAt, aspect), finalShot(aspect), amount);
    // The camera keeps drifting a little, so the last frame is never quite still.
    shot.pos.x += (seconds - PULL_BACK.at) * DRIFT_SPEED;
    return shot;
  }
  if (seconds >= LEAVE_HILL_AT) return leaveHill(seconds, turtleAt, aspect);
  return keyedShot(seconds);
}

/** The camera's field of view, up and down, in degrees, for a picture of this width over height. */
export function fieldOfViewFor(aspect: number): number {
  if (aspect >= NARROWEST_FULL_VIEW) return FIELD_OF_VIEW;
  const halfAcross = Math.tan(THREE.MathUtils.degToRad(FIELD_OF_VIEW / 2)) * NARROWEST_FULL_VIEW;
  return THREE.MathUtils.radToDeg(2 * Math.atan(halfAcross / aspect));
}
