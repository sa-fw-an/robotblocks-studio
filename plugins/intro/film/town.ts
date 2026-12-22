import * as THREE from 'three';
import { TOWN } from '../colors';
import { groundHeight } from './land';
import type { Spot } from './land';
import { plaster, roofTiles } from './town-textures';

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

function solid(
  geometry: THREE.BufferGeometry,
  material: THREE.Material | THREE.Material[],
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** The pictures every house shares. */
type Surfaces = { tiles: THREE.Texture; plaster: THREE.Texture };

// Walls, a stone base, a tiled roof and a chimney.
function houseBody(size: HouseSize, index: number, surfaces: Surfaces): THREE.Mesh[] {
  const wallColor = TOWN.walls[index % TOWN.walls.length] ?? TOWN.stoneBase;
  const roofColor = TOWN.roofs[index % TOWN.roofs.length] ?? TOWN.chimney;
  const wall = standard(wallColor, 0.95);
  wall.map = surfaces.plaster;
  const roofing = standard(roofColor, 0.8);
  roofing.map = surfaces.tiles;
  const walls = solid(new THREE.BoxGeometry(size.width, size.height, size.depth), wall);
  walls.position.y = size.height / 2;
  const base = solid(
    new THREE.BoxGeometry(size.width + 0.12, 0.5, size.depth + 0.12),
    standard(TOWN.stoneBase, 0.95),
  );
  base.position.y = 0.25;
  // The triangle of wall under the roof's ends stays the wall's colour.
  const roof = solid(roofGeometry(size), [wall, roofing]);
  roof.position.y = size.height;
  const chimney = solid(new THREE.BoxGeometry(0.45, 1.3, 0.45), standard(TOWN.chimney, 0.9));
  chimney.position.set(size.width * 0.25, size.height + size.roofHeight * 0.55, -size.depth * 0.15);
  return [base, walls, roof, chimney];
}

const bar = (width: number, height: number, material: THREE.Material): THREE.Mesh =>
  new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.08), material);

// A window: glass in a frame with a cross, a sill, and a shutter on each side.
function makeWindow(glass: THREE.Material, index: number): THREE.Group {
  const frame = standard(TOWN.frame, 0.6);
  const shutter = standard(TOWN.shutters[index % TOWN.shutters.length] ?? TOWN.door, 0.7);
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.84), glass);
  pane.position.z = 0.02;
  const outline: readonly (readonly [number, number, number, number])[] = [
    [0, 0.44, 0.74, 0.07],
    [0, -0.46, 0.86, 0.1],
    [-0.34, 0, 0.07, 0.94],
    [0.34, 0, 0.07, 0.94],
    [0, 0, 0.04, 0.86],
    [0, 0.06, 0.64, 0.04],
  ];
  const parts = outline.map(([x, y, width, height]) => {
    const part = bar(width, height, frame);
    part.position.set(x, y, 0.03);
    return part;
  });
  const shutters = [-1, 1].map((side) => {
    const part = bar(0.3, 0.92, shutter);
    part.position.set(side * 0.54, 0, 0.02);
    return part;
  });
  const whole = new THREE.Group();
  whole.add(pane, ...parts, ...shutters);
  return whole;
}

// A panelled door in its frame, with a stone step.
function makeDoor(): THREE.Group {
  const frame = bar(0.95, 1.65, standard(TOWN.frame, 0.6));
  const panel = bar(0.76, 1.52, standard(TOWN.door, 0.65));
  panel.position.set(0, -0.04, 0.03);
  const step = solid(new THREE.BoxGeometry(1.2, 0.18, 0.5), standard(TOWN.stoneBase, 0.95));
  step.position.set(0, -0.84, 0.25);
  const door = new THREE.Group();
  door.add(frame, panel, step);
  return door;
}

// A door between two windows on the front, and a window on each side wall.
function houseOpenings(size: HouseSize, glass: THREE.Material, index: number): THREE.Group[] {
  const front = size.depth / 2;
  const height = size.height * 0.62;
  const places: readonly (readonly [number, number, number])[] = [
    [-size.width * 0.31, front, 0],
    [size.width * 0.31, front, 0],
    [size.width / 2, 0, Math.PI / 2],
    [-size.width / 2, 0, -Math.PI / 2],
  ];
  const windows = places.map(([x, depth, turn]) => {
    const opening = makeWindow(glass, index);
    opening.position.set(x, height, depth);
    opening.rotation.y = turn;
    return opening;
  });
  const door = makeDoor();
  door.position.set(0, 1.1, front);
  return [...windows, door];
}

function makeHouse(random: () => number, spot: Spot, index: number, surfaces: Surfaces): House {
  const size = {
    width: 4.4 + random() * 1.4,
    height: 2.7 + random() * 0.7,
    depth: 3.4 + random() * 0.8,
    roofHeight: 2 + random() * 0.6,
  };
  const glass = new THREE.MeshStandardMaterial({
    color: TOWN.glass,
    emissive: TOWN.windowLight,
    emissiveIntensity: 0,
    roughness: 0.3,
  });
  const house = new THREE.Group();
  house.add(...houseOpenings(size, glass, index), ...houseBody(size, index, surfaces));
  house.position.set(spot.x, groundHeight(spot) - 0.25, spot.z);
  house.rotation.y = Math.atan2(-spot.x, -spot.z) + (random() - 0.5) * 0.4;
  return { house, glass };
}

/** The town: each house, and its window glass so the film can light it. */
export function makeTown(random: () => number): House[] {
  const surfaces = { tiles: roofTiles(), plaster: plaster() };
  return HOUSE_SPOTS.map((spot, i) => makeHouse(random, spot, i, surfaces));
}
