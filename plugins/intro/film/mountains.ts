import * as THREE from 'three';
import { HAZE_STOPS, MOUNTAIN } from '../colors';
import { smoothstep } from './easing';
import { fbm, ridged } from './noise';
import { updateClouds } from './clouds';
import type { Clouds } from './clouds';
import { canvasPen, makeCanvas } from './painted-texture';

/** The far background: mountain ranges, clouds and a haze band on the horizon. */
export type Background = {
  mountains: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>[];
  clouds: Clouds;
  haze: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>;
};

type Range = { z: number; depth: number; height: number; haze: number; seed: number };
// Three ranges, each further, taller, bluer and paler, like real distant air.
const RANGES: readonly Range[] = [
  { z: -200, depth: 110, height: 42, haze: 0.1, seed: 1.3 },
  { z: -290, depth: 140, height: 78, haze: 0.2, seed: 4.7 },
  { z: -420, depth: 170, height: 130, haze: 0.34, seed: 9.1 },
];
const ROCK_COLORS = {
  rock: new THREE.Color(MOUNTAIN.rock),
  darkRock: new THREE.Color(MOUNTAIN.darkRock),
  forest: new THREE.Color(MOUNTAIN.forest),
  meadow: new THREE.Color(MOUNTAIN.meadow),
  snow: new THREE.Color(MOUNTAIN.snow),
};
const rangeHaze = new WeakMap<THREE.Mesh, number>();

// Colours a range by height and steepness: forest and meadow low and gentle, rock where steep, snow on top.
function paintRange(geometry: THREE.PlaneGeometry, range: Range): void {
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const colors: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const height = position.getY(i) / range.height;
    const steep = 1 - normal.getY(i);
    const color = ROCK_COLORS.meadow
      .clone()
      .lerp(ROCK_COLORS.forest, smoothstep(0.05, 0.25, height));
    const rockShade = fbm(position.getX(i) * 0.05, position.getZ(i) * 0.05, 3);
    const rock = ROCK_COLORS.rock.clone().lerp(ROCK_COLORS.darkRock, rockShade);
    color.lerp(rock, smoothstep(0.18, 0.4, steep + height * 0.5));
    color.lerp(
      ROCK_COLORS.snow,
      smoothstep(38, 58, position.getY(i)) * (1 - smoothstep(0.45, 0.7, steep)),
    );
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
}

function rangeHeight(x: number, along: number, range: Range): number {
  const profile = Math.sin(Math.PI * Math.min(1, Math.max(0, along))) ** 0.7;
  const peaks =
    ridged(x * 0.005 + range.seed, (along - 0.5) * range.depth * 0.012 + range.seed * 2) *
    (0.55 + 0.7 * fbm(x * 0.0018 + range.seed, range.seed, 3));
  return range.height * profile * peaks - 3;
}

function makeRange(range: Range): Background['mountains'][number] {
  const geometry = new THREE.PlaneGeometry(1600, range.depth, 400, 56);
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const along = position.getZ(i) / range.depth + 0.5;
    position.setY(i, rangeHeight(position.getX(i), along, range));
  }
  geometry.computeVertexNormals();
  paintRange(geometry, range);
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }),
  );
  mesh.position.z = range.z;
  rangeHaze.set(mesh, range.haze);
  return mesh;
}

/** The mountain ranges. */
export function makeMountains(): Background['mountains'] {
  return RANGES.map(makeRange);
}

/** A pale band along the horizon, fading upward, in the fog colour: distant air. */
export function makeHaze(): Background['haze'] {
  const canvas = makeCanvas(4, 128);
  const pen = canvasPen(canvas);
  const fade = pen.createLinearGradient(0, 0, 0, 128);
  [0, 0.65, 1].forEach((stop, i) => {
    fade.addColorStop(stop, HAZE_STOPS[i] ?? '');
  });
  pen.fillStyle = fade;
  pen.fillRect(0, 0, 4, 128);
  const material = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(canvas),
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    fog: false,
  });
  const haze = new THREE.Mesh(new THREE.CylinderGeometry(650, 650, 90, 64, 1, true), material);
  haze.position.y = 30;
  return haze;
}

/** The air's colours at a moment: the fog, the clouds' sunlit and shaded sides, and which side the sun is on. */
export type Air = {
  fogColor: THREE.Color;
  cloudLit: THREE.Color;
  cloudShade: THREE.Color;
  isSunOnLeft: boolean;
};

/** Moves and colours the background for one moment: clouds drift and face the sun, far things take the air's colour. */
export function updateBackground(parts: Background, seconds: number, air: Air): void {
  const { fogColor, cloudLit, cloudShade, isSunOnLeft } = air;
  updateClouds(parts.clouds, seconds, { lit: cloudLit, shade: cloudShade, isSunOnLeft });
  for (const range of parts.mountains) {
    const haze = rangeHaze.get(range) ?? 0;
    range.material.color.setRGB(1, 1, 1).lerp(fogColor, haze);
    range.material.emissive.copy(fogColor).multiplyScalar(haze * 0.55);
  }
  parts.haze.material.color.copy(fogColor);
}
