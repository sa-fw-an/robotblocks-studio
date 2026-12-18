import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { AIR, GROUND, LIGHTS } from '../colors';
import { smoothstep } from './easing';
import { groundHeight, seeded } from './land';
import { makeLake } from './lake';
import type { Lake } from './lake';
import { makeClouds } from './clouds';
import { makeHaze, makeMountains } from './mountains';
import type { Background } from './mountains';
import { fbm } from './noise';
import { paintPixels } from './painted-texture';
import { makeFlowers, makeGrass } from './grass';
import { makeTown } from './town';
import { makeTrees } from './trees';

const WORLD_SEED = 7;
const FOG_DENSITY = 0.0032;
const GROUND_SIZE = 560;
const GROUND_STEPS = 260;
const GROUND_DETAIL_REPEAT = 90;
const GROUND_DETAIL_SIZE = 128;
const SKY_SIZE = 3000;

/** The lights the film changes over time. */
type WorldLights = {
  sun: THREE.DirectionalLight;
  moon: THREE.DirectionalLight;
  sky: THREE.HemisphereLight;
};

/** What the film changes in the world over time. */
export type World = {
  // Where the sun is, as a direction; the sky is drawn from it.
  sunPosition: THREE.Vector3;
  fog: THREE.FogExp2;
  wind: { value: number };
  lake: Lake;
  background: Background;
  lights: WorldLights;
  windows: THREE.MeshStandardMaterial[];
};

// A fine pattern of light and dark specks, repeated over the ground so it never looks flat.
function groundDetail(): THREE.CanvasTexture {
  const texture = paintPixels(GROUND_DETAIL_SIZE, GROUND_DETAIL_SIZE, (x, y) => {
    const tone = 200 + 55 * fbm(x / 9, y / 9, 4);
    return [tone, tone, tone * 0.96, 255];
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(GROUND_DETAIL_REPEAT, GROUND_DETAIL_REPEAT);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const GROUND_COLORS = {
  deep: new THREE.Color(GROUND.deep),
  meadow: new THREE.Color(GROUND.meadow),
  sunny: new THREE.Color(GROUND.sunny),
  dry: new THREE.Color(GROUND.dry),
  mud: new THREE.Color(GROUND.mud),
};

// Ground colour in patches of deep and sunny greens, a little dry grass, and mud by the lake.
function groundColor(x: number, depth: number, height: number): THREE.Color {
  const patch = fbm(x * 0.06, depth * 0.06, 4);
  const color = GROUND_COLORS.deep.clone();
  color.lerp(GROUND_COLORS.meadow, smoothstep(0.3, 0.6, patch));
  color.lerp(GROUND_COLORS.sunny, smoothstep(0.55, 0.75, patch) * 0.7);
  const dryness = smoothstep(0.62, 0.8, fbm(x * 0.15 + 9, depth * 0.15, 3));
  color.lerp(GROUND_COLORS.dry, dryness * 0.35);
  if (height < 0.1) color.lerp(GROUND_COLORS.mud, smoothstep(0.1, -0.8, height));
  return color;
}

function makeTerrain(): THREE.Mesh {
  const geometry = new THREE.PlaneGeometry(GROUND_SIZE, GROUND_SIZE, GROUND_STEPS, GROUND_STEPS);
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.getAttribute('position');
  const colors: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const depth = position.getZ(i);
    const height = groundHeight({ x, z: depth });
    position.setY(i, height);
    const color = groundColor(x, depth, height);
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: groundDetail(),
    roughness: 1,
  });
  const terrain = new THREE.Mesh(geometry, material);
  terrain.receiveShadow = true;
  return terrain;
}

function makeSun(): THREE.DirectionalLight {
  const sun = new THREE.DirectionalLight(LIGHTS.sun, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -45,
    right: 45,
    top: 45,
    bottom: -45,
    near: 1,
    far: 320,
  });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.target.position.set(4, 0, -10);
  return sun;
}

function makeLights(scene: THREE.Scene): WorldLights {
  const sun = makeSun();
  const moon = new THREE.DirectionalLight(LIGHTS.moon, 0);
  moon.position.set(-30, 60, 40);
  const sky = new THREE.HemisphereLight(LIGHTS.skyAbove, LIGHTS.skyBelow, 0.8);
  const fill = new THREE.DirectionalLight(LIGHTS.fill, 0.9);
  fill.position.set(-20, 25, 60);
  // A cool light from behind that outlines the blocks and the turtle against the sky.
  const rim = new THREE.DirectionalLight(LIGHTS.rim, 1.4);
  rim.position.set(10, 30, -60);
  scene.add(sun, sun.target, moon, sky, fill, rim);
  return { sun, moon, sky };
}

function makeSky(sunPosition: THREE.Vector3): Sky {
  const sky = new Sky();
  sky.scale.setScalar(SKY_SIZE);
  const uniforms = sky.material.uniforms;
  uniforms.turbidity = { value: 6 };
  uniforms.rayleigh = { value: 2 };
  uniforms.sunPosition = { value: sunPosition };
  return sky;
}

/** Builds the whole world into `scene`: land, grass, flowers, trees, a lake, a town, mountains, clouds, sky and
    light. It uses one seeded list of random numbers, so it is the same every time. */
export function buildWorld(scene: THREE.Scene): World {
  const random = seeded(WORLD_SEED);
  const wind = { value: 0 };
  const sunPosition = new THREE.Vector3();
  const sky = makeSky(sunPosition);
  const fog = new THREE.FogExp2(AIR.fogDusk, FOG_DENSITY);
  scene.fog = fog;
  const background = { mountains: makeMountains(), clouds: makeClouds(random), haze: makeHaze() };
  const town = makeTown(random);
  const lake = makeLake();
  scene.add(
    sky,
    background.haze,
    ...background.mountains,
    ...background.clouds.drifting.map((cloud) => cloud.sprite),
    makeTerrain(),
    lake.water,
  );
  scene.add(...makeGrass(random, wind), makeFlowers(random), ...makeTrees(random, wind));
  scene.add(...town.map((house) => house.house));
  const windows = town.map((house) => house.glass);
  return { sunPosition, fog, wind, lake, background, lights: makeLights(scene), windows };
}
