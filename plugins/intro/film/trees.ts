import * as THREE from 'three';
import { distanceFromHillTop, groundHeight, isInLake, isKeptClear } from './land';
import type { Spot } from './land';
import { broadleafGeometry, pineGeometry } from './tree-shapes';
import { treeMaterial } from './wind';
import type { Wind } from './wind';

const NEAR_COUNT = 70;
const FAR_COUNT = 1800;
const NEAR_AREA = { left: -70, right: 70, back: -75, front: 12 };
const FAR_AREA = { left: -230, right: 230, back: -175, front: -70 };
const HILL_CLEAR = 2.5;

type Area = typeof NEAR_AREA;
/** One tree to plant: where, how big, and which of the shapes. */
export type TreeSpot = Spot & { size: number; shape: number };

const isInBox = (
  spot: Spot,
  box: { left: number; right: number; back: number; front: number },
): boolean => spot.x > box.left && spot.x < box.right && spot.z > box.back && spot.z < box.front;

// No trees close round the stack, under the drawing, in the town, on the turtle's hill, in the lake, or where
// the story is kept clear.
function isFreeForTree(spot: Spot): boolean {
  const isNearStack = spot.x * spot.x + spot.z * spot.z < 140;
  const isUnderDrawing = isInBox(spot, { left: 6, right: 30, back: -12, front: 4 });
  const isInTown = isInBox(spot, { left: -16, right: 34, back: -66, front: -34 });
  const isOnHill = distanceFromHillTop(spot) < HILL_CLEAR;
  return (
    !isNearStack &&
    !isUnderDrawing &&
    !isInTown &&
    !isOnHill &&
    !isInLake(spot) &&
    !isKeptClear(spot)
  );
}

/** Where `count` trees grow in an area, each given one of `shapeCount` shapes and a size between `sizes`. */
export function listTreeSpots(
  random: () => number,
  count: number,
  area: Area,
  sizes: { shapeCount: number; smallest: number; largest: number },
): TreeSpot[] {
  const spots: TreeSpot[] = [];
  while (spots.length < count) {
    const spot = {
      x: area.left + random() * (area.right - area.left),
      z: area.back + random() * (area.front - area.back),
    };
    if (!isFreeForTree(spot)) continue;
    const shape = Math.floor(random() * sizes.shapeCount);
    spots.push({
      ...spot,
      shape,
      size: sizes.smallest + random() * (sizes.largest - sizes.smallest),
    });
  }
  return spots;
}

// One instanced mesh per shape, so thousands of trees cost a few draws.
function plantShape(
  random: () => number,
  shape: THREE.BufferGeometry,
  material: THREE.Material,
  spots: TreeSpot[],
) {
  const trees = new THREE.InstancedMesh(shape, material, Math.max(1, spots.length));
  const place = new THREE.Object3D();
  spots.forEach((spot, i) => {
    place.position.set(spot.x, groundHeight(spot) - 0.15, spot.z);
    place.rotation.y = random() * Math.PI * 2;
    place.scale.setScalar(spot.size);
    place.updateMatrix();
    trees.setMatrixAt(i, place.matrix);
    const hue = new THREE.Color().setHSL(
      0.27 + random() * 0.06,
      0.35 + random() * 0.2,
      0.55 + random() * 0.2,
    );
    trees.setColorAt(i, hue);
  });
  trees.computeBoundingSphere();
  return trees;
}

function plantTrees(
  random: () => number,
  shapes: THREE.BufferGeometry[],
  material: THREE.Material,
  spots: TreeSpot[],
): THREE.InstancedMesh[] {
  return shapes.map((shape, index) =>
    plantShape(
      random,
      shape,
      material,
      spots.filter((spot) => spot.shape === index),
    ),
  );
}

/** Trees near the story, which cast shadows, and a forest on the far hills for depth. */
export function makeTrees(random: () => number, wind: Wind): THREE.InstancedMesh[] {
  const material = treeMaterial(wind);
  const broadleaves = [1, 7, 13].map((seed) => broadleafGeometry(random, seed));
  const shapes = [...broadleaves, pineGeometry(random), pineGeometry(random)];
  const nearSpots = listTreeSpots(random, NEAR_COUNT, NEAR_AREA, {
    shapeCount: 5,
    smallest: 0.8,
    largest: 1.5,
  });
  const near = plantTrees(random, shapes, material, nearSpots);
  near.forEach((trees) => {
    trees.castShadow = true;
    trees.receiveShadow = true;
  });
  const pines = shapes.slice(3);
  const farSpots = listTreeSpots(random, FAR_COUNT, FAR_AREA, {
    shapeCount: 2,
    smallest: 1.1,
    largest: 2,
  });
  return [...near, ...plantTrees(random, pines, material, farSpots)];
}
