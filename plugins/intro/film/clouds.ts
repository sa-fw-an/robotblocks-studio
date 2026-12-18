import * as THREE from 'three';
import { clamp01, smoothstep } from './easing';
import { fbm } from './noise';

type CloudLayer = {
  count: number;
  distance: [number, number];
  height: [number, number];
  width: [number, number];
  flat: number;
  drift: number;
};
type Drifting = { sprite: THREE.Sprite; startX: number; drift: number };

/** The clouds, the few pictures they share, and the two colours that light them. */
export type Clouds = {
  drifting: Drifting[];
  materials: THREE.SpriteMaterial[];
  // The colour of a cloud's shaded side, from the sky around it, and which side the sun is on (0 left, 1 right).
  shade: { value: THREE.Color };
  sunOnRight: { value: number };
};

const CLOUD_LAYERS: readonly CloudLayer[] = [
  { count: 9, distance: [150, 210], height: [44, 64], width: [80, 130], flat: 0.42, drift: 0.9 },
  { count: 12, distance: [230, 330], height: [64, 96], width: [130, 200], flat: 0.36, drift: 0.6 },
  {
    count: 8,
    distance: [350, 460],
    height: [104, 140],
    width: [230, 330],
    flat: 0.24,
    drift: 0.35,
  },
];
const CLOUD_SEEDS = [1.7, 5.3, 8.9];
const PICTURE = { width: 256, height: 128 };
// How the sunlight is traced through a cloud: steps toward the sun, their size in pixels, how much each dims.
const LIGHT = { steps: 4, across: 5, up: 3, dimming: 1.1 };

// How thick the cloud is at a spot of its picture, 0 to 1: a flat base, a lumpy top, and soft wisps.
function cloudDensity(seed: number, across: number, up: number): number {
  const middle = Math.sin(Math.PI * across) ** 0.8;
  const top = 0.2 + 0.7 * middle * fbm(across * 4 + seed, seed * 3, 3);
  const body = smoothstep(0.04, 0.2, up) * smoothstep(-0.05, 0.25, top - up);
  const detail = fbm(across * 10 + seed, up * 6 + seed * 2, 5);
  return clamp01(body * (0.45 + 1.1 * detail) - 0.25);
}

// How much sunlight reaches a spot, coming from one side and from above: thick cloud in the way dims it.
function lightAt(density: Float32Array, column: number, row: number, side: number): number {
  let inTheWay = 0;
  for (let step = 1; step <= LIGHT.steps; step++) {
    const x = Math.min(PICTURE.width - 1, Math.max(0, column + side * step * LIGHT.across));
    const y = Math.min(PICTURE.height - 1, row + step * LIGHT.up);
    inTheWay += density[y * PICTURE.width + x] ?? 0;
  }
  return clamp01(0.3 + 0.7 * Math.exp(-LIGHT.dimming * inTheWay) + 0.15 * (row / PICTURE.height));
}

// One cloud picture: red is how lit each spot is with the sun on the left, green with it on the right,
// alpha is how thick the cloud is. It is plain data, so soft edges keep their light and show no dark rim.
function paintCloud(seed: number): THREE.DataTexture {
  const { width, height } = PICTURE;
  const density = new Float32Array(width * height);
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++)
      density[row * width + column] = cloudDensity(seed, column / (width - 1), row / (height - 1));
  }
  const data = new Uint8Array(width * height * 4);
  density.forEach((thick, i) => {
    const column = i % width;
    const row = Math.floor(i / width);
    const fromLeft = lightAt(density, column, row, -1);
    const fromRight = lightAt(density, column, row, 1);
    data.set([255 * fromLeft, 255 * fromRight, 0, 255 * smoothstep(0, 0.55, thick)], i * 4);
  });
  const texture = new THREE.DataTexture(data, width, height);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

// The sunlit side takes the material's colour, the shaded side the sky's colour.
function cloudMaterial(picture: THREE.Texture, clouds: Pick<Clouds, 'shade' | 'sunOnRight'>) {
  const material = new THREE.SpriteMaterial({
    map: picture,
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uShade = clouds.shade;
    shader.uniforms.uSunOnRight = clouds.sunOnRight;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform vec3 uShade;\nuniform float uSunOnRight;',
      )
      .replace(
        '#include <map_fragment>',
        `vec4 cloud = texture2D( map, vMapUv );
        float light = mix( cloud.r, cloud.g, uSunOnRight );
        diffuseColor = vec4( mix( uShade, diffuse, light ), opacity * cloud.a );`,
      );
  };
  return material;
}

const between = (random: () => number, [low, high]: [number, number]): number =>
  low + random() * (high - low);

function makeCloud(
  random: () => number,
  layer: CloudLayer,
  material: THREE.SpriteMaterial,
): Drifting {
  const sprite = new THREE.Sprite(material);
  const width = between(random, layer.width);
  sprite.scale.set(width, width * layer.flat, 1);
  const distance = between(random, layer.distance);
  const startX = -1.4 * distance + random() * 2.8 * distance;
  sprite.position.set(startX, between(random, layer.height), -distance);
  return { sprite, startX, drift: layer.drift };
}

/** Clouds in three layers, from a few pictures painted once, lit from the sun's side. */
export function makeClouds(random: () => number): Clouds {
  const light = { shade: { value: new THREE.Color() }, sunOnRight: { value: 0 } };
  const materials = CLOUD_SEEDS.map((seed) => cloudMaterial(paintCloud(seed), light));
  const drifting = CLOUD_LAYERS.flatMap((layer) =>
    Array.from({ length: layer.count }, () => {
      const material = materials[Math.floor(random() * materials.length)] ?? materials[0];
      if (material === undefined) throw new Error('The clouds have no pictures');
      return makeCloud(random, layer, material);
    }),
  );
  return { drifting, materials, ...light };
}

/** Moves the clouds for one moment and lights them: `lit` on the sun's side, `shade` on the other. */
export function updateClouds(
  clouds: Clouds,
  seconds: number,
  colors: { lit: THREE.Color; shade: THREE.Color; isSunOnLeft: boolean },
): void {
  for (const { sprite, startX, drift } of clouds.drifting)
    sprite.position.x = startX + seconds * drift;
  for (const material of clouds.materials) material.color.copy(colors.lit);
  clouds.shade.value.copy(colors.shade);
  clouds.sunOnRight.value = colors.isSunOnLeft ? 0 : 1;
}
