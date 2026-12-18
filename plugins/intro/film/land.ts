import { smoothstep } from './easing';
import { fbm } from './noise';

/** A place on the ground, seen from above: x across, z toward the camera. */
export type Spot = { x: number; z: number };

export const TURTLE_HILL: Spot = { x: 16, z: 7 };
export const LAKE = { x: -20, z: -14, width: 12, depth: 7, level: -0.35 };

/** A repeatable list of random numbers from 0 to 1, so every run of the film looks the same. */
export function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

// How deep the lake is at a spot: 0 far from it, about 1 in its middle.
function lakeShape(spot: Spot): number {
  return ((spot.x - LAKE.x) / LAKE.width) ** 2 + ((spot.z - LAKE.z) / LAKE.depth) ** 2;
}

/** Height of the land: rolling hills, a flat meadow in the middle, the turtle's hill and a lake. */
export function groundHeight(spot: Spot): number {
  const { x, z: depth } = spot;
  const rolling =
    1.6 * Math.sin(x * 0.045 + 1.3) * Math.cos(depth * 0.05) +
    0.8 * Math.sin(x * 0.11 + depth * 0.07) +
    0.3 * Math.sin(x * 0.23 - depth * 0.19);
  const bumps = (fbm(x * 0.04, depth * 0.04, 4) - 0.47) * 1.6;
  const farHills = smoothstep(30, 140, -depth) * 12 * (0.6 + 0.4 * Math.sin(x * 0.025));
  const meadow = 1 - Math.exp(-(x * x + depth * depth) / 160);
  const hill = 3.2 * Math.exp(-((x - TURTLE_HILL.x) ** 2 + (depth - TURTLE_HILL.z) ** 2) / 40);
  const lake = -2.4 * Math.exp(-lakeShape(spot) * 1.6);
  return (rolling + bumps + farHills) * meadow + hill + lake;
}

export const isInLake = (spot: Spot): boolean => lakeShape(spot) < 1.15;

/** How far a spot is from the top of the turtle's hill. */
export const distanceFromHillTop = ({ x, z: depth }: Spot): number =>
  Math.hypot(x - TURTLE_HILL.x, depth - TURTLE_HILL.z);

/** No grass or trees in front of the block stack, or where the low camera stands. */
export function isKeptClear({ x, z: depth }: Spot): boolean {
  const isInFrontOfStack = x > -6 && x < 8 && depth > -3 && depth < 9;
  const isUnderCamera = x > 4 && x < 12 && depth > 12 && depth < 20;
  return isInFrontOfStack || isUnderCamera;
}
