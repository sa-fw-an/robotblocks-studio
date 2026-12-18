import * as THREE from 'three';
import { TOWN } from '../colors';
import { groundHeight } from './land';
import type { Spot } from './land';

const HOUSE_SPOTS: readonly Spot[] = [
  [-12, -44],
  [-6, -50],
  [0, -42],
  [5, -55],
  [10, -46],
  [15, -52],
  [20, -41],
  [25, -49],
  [30, -44],
  [-2, -60],
  [12, -62],
  [22, -60],
  [-9, -57],
  [28, -57],
].map(([x = 0, depth = 0]) => ({ x, z: depth }));
const ROOF_OVERHANG = 0.45;

/** A house, and its window glass, whose warm light the film turns up. */
export type House = { house: THREE.Group; glass: THREE.MeshStandardMaterial };

type HouseSize = { width: number; height: number; depth: number; roofHeight: number };

function roofGeometry(size: HouseSize): THREE.ExtrudeGeometry {
  const half = size.width / 2 + ROOF_OVERHANG;
  const length = size.depth + 2 * ROOF_OVERHANG;
  const shape = new THREE.Shape();
  shape.moveTo(-half, -0.05);
  shape.lineTo(half, -0.05);
  shape.lineTo(0, size.roofHeight);
  shape.closePath();
  const bevel = { bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 2 };
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: length, ...bevel });
  geometry.translate(0, 0, -length / 2);
  return geometry;
}

const standard = (color: string, roughness = 0.85) =>
  new THREE.MeshStandardMaterial({ color, roughness });

function solid(geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// Walls, a stone base, a pitched roof and a chimney.
function houseBody(size: HouseSize, index: number): THREE.Mesh[] {
  const wallColor = TOWN.walls[index % TOWN.walls.length] ?? TOWN.stoneBase;
  const roofColor = TOWN.roofs[index % TOWN.roofs.length] ?? TOWN.chimney;
  const walls = solid(
    new THREE.BoxGeometry(size.width, size.height, size.depth),
    standard(wallColor),
  );
  walls.position.y = size.height / 2;
  const base = solid(
    new THREE.BoxGeometry(size.width + 0.12, 0.4, size.depth + 0.12),
    standard(TOWN.stoneBase, 0.95),
  );
  base.position.y = 0.2;
  const roof = solid(roofGeometry(size), standard(roofColor, 0.7));
  roof.position.y = size.height;
  const chimney = solid(new THREE.BoxGeometry(0.45, 1.3, 0.45), standard(TOWN.chimney, 0.9));
  chimney.position.set(size.width * 0.25, size.height + size.roofHeight * 0.55, -size.depth * 0.15);
  return [base, walls, roof, chimney];
}

// Two windows and a door on the front.
function houseFront(size: HouseSize, glass: THREE.Material): THREE.Mesh[] {
  const front = size.depth / 2 + 0.01;
  const panes = [-1, 1].map((side) => {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.7), glass);
    pane.position.set(side * size.width * 0.27, size.height * 0.6, front);
    return pane;
  });
  const door = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 1.25), standard(TOWN.door, 0.8));
  door.position.set(0, 0.85, front);
  return [...panes, door];
}

function makeHouse(random: () => number, spot: Spot, index: number): House {
  const size = {
    width: 3.2 + random() * 1.2,
    height: 2.7 + random() * 0.7,
    depth: 3.4 + random() * 0.8,
    roofHeight: 1.5 + random() * 0.5,
  };
  const glass = new THREE.MeshStandardMaterial({
    color: TOWN.glass,
    emissive: TOWN.windowLight,
    emissiveIntensity: 0,
    roughness: 0.3,
  });
  const house = new THREE.Group();
  house.add(...houseFront(size, glass), ...houseBody(size, index));
  house.position.set(spot.x, groundHeight(spot) - 0.25, spot.z);
  house.rotation.y = Math.atan2(-spot.x, -spot.z) + (random() - 0.5) * 0.4;
  return { house, glass };
}

/** The town: each house, and its window glass so the film can light it. */
export function makeTown(random: () => number): House[] {
  return HOUSE_SPOTS.map((spot, i) => makeHouse(random, spot, i));
}
