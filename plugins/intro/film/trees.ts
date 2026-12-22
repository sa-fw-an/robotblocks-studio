import * as THREE from 'three';
import { distanceFromHillTop, groundHeight, isInLake, isKeptClear } from './land';
import type { Spot } from './land';
import { leafSpray, needleBranch, pinePicture } from './leaf-pictures';
import { broadleafShape, farPineShape, pineShape } from './tree-shapes';
import { leafMaterial, treeMaterial } from './wind';
import type { Wind } from './wind';

const NEAR_COUNT = 70;
const FAR_COUNT = 3200;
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

// No trees close round the stack, under the drawing or in front of it, in the town, on the turtle's hill, in the lake, or where
// the story is kept clear.
function isFreeForTree(spot: Spot): boolean {
  const isNearStack = spot.x * spot.x + spot.z * spot.z < 140;
  const isUnderDrawing = isInBox(spot, { left: 4, right: 32, back: -14, front: 14 });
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

// Where each tree of one shape stands, how it is turned, and its own shade.
type Planting = { matrix: THREE.Matrix4; shade: THREE.Color };

function plantSpots(random: () => number, spots: TreeSpot[]): Planting[] {
  const place = new THREE.Object3D();
  return spots.map((spot) => {
    place.position.set(spot.x, groundHeight(spot) - 0.15, spot.z);
    place.rotation.y = random() * Math.PI * 2;
    place.scale.setScalar(spot.size);
    place.scale.y *= 0.9 + random() * 0.25;
    place.updateMatrix();
    const shade = new THREE.Color().setHSL(
      0.16 + random() * 0.12,
      0.25 + random() * 0.2,
      0.62 + random() * 0.2,
    );
    return { matrix: place.matrix.clone(), shade };
  });
}

// One instanced mesh for every tree of a shape, so thousands of trees cost a few draws.
function plant(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  plantings: Planting[],
): THREE.InstancedMesh {
  const trees = new THREE.InstancedMesh(geometry, material, Math.max(1, plantings.length));
  plantings.forEach(({ matrix, shade }, i) => {
    trees.setMatrixAt(i, matrix);
    trees.setColorAt(i, shade);
  });
  trees.count = plantings.length;
  trees.computeBoundingSphere();
  return trees;
}

/** Trees near the story, which cast shadows, and a forest on the far hills for depth. */
export function makeTrees(random: () => number, wind: Wind): THREE.InstancedMesh[] {
  const bark = treeMaterial(wind);
  const leaf = leafMaterial(wind, leafSpray(random));
  const needle = leafMaterial(wind, needleBranch(random));
  const broadleaves = [1, 2, 3].map(() => ({ shape: broadleafShape(random), leaves: leaf }));
  const pines = [1, 2].map(() => ({ shape: pineShape(random), leaves: needle }));
  const kinds = [...broadleaves, ...pines];
  const nearSpots = listTreeSpots(random, NEAR_COUNT, NEAR_AREA, {
    shapeCount: kinds.length,
    smallest: 0.8,
    largest: 1.5,
  });
  const near = kinds.flatMap(({ shape, leaves }, index) => {
    const plantings = plantSpots(
      random,
      nearSpots.filter((spot) => spot.shape === index),
    );
    return [plant(shape.wood, bark, plantings), plant(shape.leaves, leaves, plantings)];
  });
  for (const trees of near) {
    trees.castShadow = true;
    trees.receiveShadow = true;
  }
  const farSpots = listTreeSpots(random, FAR_COUNT, FAR_AREA, {
    shapeCount: 1,
    smallest: 1.1,
    largest: 2.2,
  });
  const farPine = leafMaterial(wind, pinePicture(random));
  return [...near, plant(farPineShape(), farPine, plantSpots(random, farSpots))];
}
