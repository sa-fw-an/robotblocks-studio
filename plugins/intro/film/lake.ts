import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import { WATER } from '../colors';
import { LAKE } from './land';
import { paintPixels } from './painted-texture';

const NORMAL_MAP_SIZE = 256;
const REFLECTION_SIZE = 512;
const RIPPLE_SIZE = 3;

// The height of the small ripples at a pixel: waves that repeat across the tile.
function rippleHeight(x: number, y: number): number {
  const across = (x / NORMAL_MAP_SIZE) * Math.PI * 2;
  const down = (y / NORMAL_MAP_SIZE) * Math.PI * 2;
  return (
    Math.sin(across * 3 + down * 2) +
    0.6 * Math.sin(across * 7 - down * 5) +
    0.35 * Math.sin(across * 11 + down * 13) +
    0.25 * Math.sin(across * 17 - down * 19)
  );
}

// The ripples stored as a normal map: each pixel says which way the water's surface faces there.
function rippleNormals(): THREE.CanvasTexture {
  const texture = paintPixels(NORMAL_MAP_SIZE, NORMAL_MAP_SIZE, (x, y) => {
    const slopeX = rippleHeight(x + 1, y) - rippleHeight(x - 1, y);
    const slopeY = rippleHeight(x, y + 1) - rippleHeight(x, y - 1);
    const normal = new THREE.Vector3(-slopeX, -slopeY, 4).normalize();
    return [
      (normal.x * 0.5 + 0.5) * 255,
      (normal.y * 0.5 + 0.5) * 255,
      (normal.z * 0.5 + 0.5) * 255,
      255,
    ];
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** The lake, and the values the film changes on it each frame. */
export type Lake = {
  water: Water;
  time: { value: number };
  sunDirection: { value: THREE.Vector3 };
  sunColor: { value: THREE.Color };
};

/** The lake: it reflects the sky and the hills, with small moving ripples and a brighter edge at low angles. */
export function makeLake(): Lake {
  const geometry = new THREE.CircleGeometry(1, 72);
  geometry.scale(LAKE.width, LAKE.depth, 1);
  const water = new Water(geometry, {
    textureWidth: REFLECTION_SIZE,
    textureHeight: REFLECTION_SIZE,
    waterNormals: rippleNormals(),
    sunDirection: new THREE.Vector3(0, 1, 0),
    sunColor: WATER.glint,
    waterColor: WATER.deep,
    distortionScale: 1.2,
    fog: true,
  });
  // The film keeps its own handles on the values it changes, so it can set them with their types.
  const lake = {
    water,
    time: { value: 0 },
    sunDirection: { value: new THREE.Vector3(0, 1, 0) },
    sunColor: { value: new THREE.Color(WATER.glint) },
  };
  const uniforms = water.material.uniforms;
  uniforms.size = { value: RIPPLE_SIZE };
  uniforms.time = lake.time;
  uniforms.sunDirection = lake.sunDirection;
  uniforms.sunColor = lake.sunColor;
  water.rotation.x = -Math.PI / 2;
  water.position.set(LAKE.x, LAKE.level, LAKE.z);
  return lake;
}
