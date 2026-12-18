import * as THREE from 'three';
import { FLOWER, GRASS_TINTS } from '../colors';
import { distanceFromHillTop, groundHeight, isInLake, isKeptClear, TURTLE_HILL } from './land';
import type { Spot } from './land';
import { smoothstep } from './easing';
import { fbm } from './noise';
import { canvasPen, makeCanvas } from './painted-texture';
import { bladeMaterial } from './wind';
import type { Wind } from './wind';

const CHUNK = 16;
// The field reaches past the bottom of the first and last wide shots, so no bare edge shows there.
const FIELD = { left: -64, right: 64, back: -48, front: 64 };
const GRASS_PER_SQUARE_METRE = 34;
const GRASS_LIMIT = 66000;
const FLOWER_COUNT = 1400;
const FLOWER_AREA = { left: -30, width: 60, back: -16, depth: 44 };
// Where the camera looks closely: grass is thickest here and thins out with distance.
const FOCUS: readonly Spot[] = [
  { x: 0, z: 4 },
  TURTLE_HILL,
  { x: 6, z: 22 },
  { x: -6, z: 24 },
  { x: -5, z: 48 },
];
const TINTS = GRASS_TINTS.map((color) => new THREE.Color(color));
const FLOWER_TINTS = FLOWER.tints.map((color) => new THREE.Color(color));

/** How thick the grass is at a spot, 0 to 1. */
function grassDensity(spot: Spot): number {
  const nearest = Math.min(...FOCUS.map((focus) => Math.hypot(spot.x - focus.x, spot.z - focus.z)));
  return 0.12 + 0.88 * Math.exp(-(nearest * nearest) / (2 * 20 * 20));
}

const isBare = (spot: Spot): boolean => isInLake(spot) || isKeptClear(spot);

// The grass on the turtle's hill top is short, like a mown lawn, so the sleeping turtle stays in sight.
const hillTrim = (spot: Spot): number => 0.3 + 0.7 * smoothstep(1.5, 4, distanceFromHillTop(spot));

// Each triangle twice, once facing each way, both with the same normals. A two-sided material would turn
// the normals round on the back face instead, so a blade or flower seen from behind would point down and go black.
function addBackFaces(geometry: THREE.BufferGeometry): void {
  const front = Array.from(geometry.getIndex()?.array ?? []);
  const back: number[] = [];
  for (let i = 0; i < front.length; i += 3) {
    back.push(front[i] ?? 0, front[i + 2] ?? 0, front[i + 1] ?? 0);
  }
  geometry.setIndex([...front, ...back]);
}

// One blade: three bends from a wide base to a sharp tip, curving forward. uv.y goes 0 at the base to 1 at the tip.
function bladeGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  for (const up of [0, 0.38, 0.72]) {
    const half = 0.045 * (1 - up);
    const lean = 0.2 * up * up;
    positions.push(-half, up, lean, half, up, lean);
    uvs.push(0, up, 1, up);
  }
  positions.push(0, 1, 0.2);
  uvs.push(0.5, 1);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  // Normals point up, so a blade is lit like the ground it grows from.
  const normals = positions.map((_unused, i) => (i % 3 === 1 ? 1 : 0));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6]);
  addBackFaces(geometry);
  return geometry;
}

function chunkSpots(random: () => number, left: number, back: number): Spot[] {
  const spots: Spot[] = [];
  const tries = CHUNK * CHUNK * GRASS_PER_SQUARE_METRE;
  for (let i = 0; i < tries; i++) {
    const spot = { x: left + random() * CHUNK, z: back + random() * CHUNK };
    if (random() > grassDensity(spot) || isBare(spot)) continue;
    spots.push(spot);
  }
  return spots;
}

/** Where every blade grows, chunk by chunk, thinned evenly so the whole field stays under the blade limit. */
export function listGrassChunks(random: () => number): Spot[][] {
  const chunks: Spot[][] = [];
  for (let left = FIELD.left; left < FIELD.right; left += CHUNK) {
    for (let back = FIELD.back; back < FIELD.front; back += CHUNK)
      chunks.push(chunkSpots(random, left, back));
  }
  const total = chunks.reduce((sum, spots) => sum + spots.length, 0);
  const keep = Math.min(1, GRASS_LIMIT / total);
  return chunks
    .map((spots) => spots.filter(() => random() < keep))
    .filter((spots) => spots.length > 0);
}

function grassChunk(
  random: () => number,
  blade: THREE.BufferGeometry,
  material: THREE.Material,
  spots: Spot[],
): THREE.InstancedMesh {
  const place = new THREE.Object3D();
  const grass = new THREE.InstancedMesh(blade, material, spots.length);
  spots.forEach((spot, i) => {
    place.position.set(spot.x, groundHeight(spot) - 0.03, spot.z);
    place.rotation.y = random() * Math.PI * 2;
    const tall =
      (0.32 + 0.5 * fbm(spot.x * 0.15, spot.z * 0.15, 3) + random() * 0.2) * hillTrim(spot);
    place.scale.set(0.8 + random() * 0.6, tall, 1);
    place.updateMatrix();
    grass.setMatrixAt(i, place.matrix);
    grass.setColorAt(i, TINTS[Math.floor(random() * TINTS.length)] ?? new THREE.Color());
  });
  grass.receiveShadow = true;
  grass.computeBoundingSphere();
  return grass;
}

/** The grass field, cut into chunks so the parts out of view are skipped, waving in the wind. */
export function makeGrass(random: () => number, wind: Wind): THREE.InstancedMesh[] {
  const blade = bladeGeometry();
  const material = bladeMaterial(wind);
  return listGrassChunks(random).map((spots) => grassChunk(random, blade, material, spots));
}

// A small five-petal flower with a yellow middle, painted once.
function flowerTexture(): THREE.CanvasTexture {
  const canvas = makeCanvas(64, 64);
  const pen = canvasPen(canvas);
  pen.fillStyle = FLOWER.petals;
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    pen.beginPath();
    pen.ellipse(32 + Math.cos(angle) * 14, 32 + Math.sin(angle) * 14, 12, 9, angle, 0, Math.PI * 2);
    pen.fill();
  }
  pen.fillStyle = FLOWER.middle;
  pen.beginPath();
  pen.arc(32, 32, 7, 0, Math.PI * 2);
  pen.fill();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function flowerSpot(random: () => number): Spot {
  for (;;) {
    const spot = {
      x: FLOWER_AREA.left + random() * FLOWER_AREA.width,
      z: FLOWER_AREA.back + random() * FLOWER_AREA.depth,
    };
    if (!isBare(spot) && random() <= grassDensity(spot)) return spot;
  }
}

/** Wildflowers dotted in the grass near the camera. */
export function makeFlowers(random: () => number): THREE.InstancedMesh {
  const flower = new THREE.PlaneGeometry(0.2, 0.2);
  flower.rotateX(-Math.PI / 2 + 0.5);
  addBackFaces(flower);
  const material = new THREE.MeshStandardMaterial({
    map: flowerTexture(),
    alphaTest: 0.5,
    roughness: 0.7,
  });
  const flowers = new THREE.InstancedMesh(flower, material, FLOWER_COUNT);
  const place = new THREE.Object3D();
  for (let i = 0; i < FLOWER_COUNT; i++) {
    const spot = flowerSpot(random);
    place.position.set(spot.x, groundHeight(spot) + 0.28 + random() * 0.25, spot.z);
    place.rotation.y = random() * Math.PI * 2;
    place.scale.setScalar(0.7 + random() * 0.7);
    place.updateMatrix();
    flowers.setMatrixAt(i, place.matrix);
    flowers.setColorAt(i, FLOWER_TINTS[i % FLOWER_TINTS.length] ?? new THREE.Color());
  }
  return flowers;
}
