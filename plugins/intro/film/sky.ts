import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { AIR } from '../colors';
import { disposeScene } from './dispose-scene';

const SKY_SIZE = 3000;
const SUN_DISK = 'L0 += ( vSunE * 19000.0 * Fex ) * sundisk;';
// The sun's own disk is far brighter than anything else: this much of it still glows, without a harsh white hole.
const SOFT_SUN_DISK = 'L0 += ( vSunE * 260.0 * Fex ) * smoothstep( 0.99965, 0.99992, cosTheta );';
// The world is lit by a small picture of the sky, painted again this often, in seconds of film.
const REPAINT_SECONDS = 0.25;
const SKY_LIGHT_BLUR = 0.04;

/** What the sky is drawn from: where the sun is, how dusty the air is, how strongly it turns light blue
    (orange with the sun low), and how far into the night it is, 0 to 1. */
export type SkyAir = {
  sunPosition: THREE.Vector3;
  dust: { value: number };
  blue: { value: number };
  night: { value: number };
};

// At night the sky turns deep blue, darker overhead, and stars come out.
const NIGHT_VALUES = 'uniform float uNight;\nuniform vec3 uNightLow;\nuniform vec3 uNightHigh;';
const SKY_COLOR = 'gl_FragColor = vec4( retColor, 1.0 );';
const NIGHT_SKY = `
  float up01 = clamp( direction.y * 2.2, 0.0, 1.0 );
  vec3 nightColor = mix( uNightLow, uNightHigh, sqrt( up01 ) );
  vec3 cell = floor( direction * 260.0 );
  float star = fract( sin( dot( cell, vec3( 12.9898, 78.233, 37.719 ) ) ) * 43758.5453 );
  float fromMiddle = length( fract( direction * 260.0 ) - 0.5 );
  nightColor += step( 0.9975, star ) * smoothstep( 0.45, 0.0, fromMiddle ) * up01 * 0.9;
  gl_FragColor = vec4( mix( retColor, nightColor, uNight ), 1.0 );`;

function makeSky(air: SkyAir, sunDisk: string): Sky {
  const sky = new Sky();
  sky.scale.setScalar(SKY_SIZE);
  sky.material.fragmentShader = sky.material.fragmentShader
    .replace(SUN_DISK, sunDisk)
    .replace(SKY_COLOR, NIGHT_SKY)
    .replace('void main()', `${NIGHT_VALUES}\nvoid main()`);
  const uniforms = sky.material.uniforms;
  uniforms.turbidity = air.dust;
  uniforms.rayleigh = air.blue;
  uniforms.uNight = air.night;
  uniforms.uNightLow = { value: new THREE.Color(AIR.skyNightLow) };
  uniforms.uNightHigh = { value: new THREE.Color(AIR.skyNightHigh) };
  uniforms.mieCoefficient = { value: 0.006 };
  uniforms.mieDirectionalG = { value: 0.82 };
  uniforms.sunPosition = { value: air.sunPosition };
  return sky;
}

/** The sky, drawn from where the sun is. */
export const makeVisibleSky = (air: SkyAir): Sky => makeSky(air, SOFT_SUN_DISK);

/** Lights a scene by its sky: every surface takes soft light, and shiny ones reflections, from the sky's own
    colours. `update` keeps it right as the sun moves, and `dispose` frees it. */
export type SkyLight = { update: (seconds: number) => void; dispose: () => void };

// The painter throws away its background's shader after each painting, and building it again stalls the film.
// This unseen box uses the same shader, so the graphics card keeps it.
function makeShaderKeeper(): THREE.Mesh<THREE.BoxGeometry, THREE.MeshBasicMaterial> {
  const material = new THREE.MeshBasicMaterial({
    side: THREE.BackSide,
    depthTest: false,
    depthWrite: false,
    colorWrite: false,
  });
  return new THREE.Mesh(new THREE.BoxGeometry(), material);
}

/** Makes the sky's light for `scene`. */
export function makeSkyLight(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  air: SkyAir,
): SkyLight {
  const painter = new THREE.PMREMGenerator(renderer);
  const skyScene = new THREE.Scene();
  const sky = makeSky(air, '');
  const shaderKeeper = makeShaderKeeper();
  skyScene.add(sky, shaderKeeper);
  let picture: THREE.WebGLRenderTarget | undefined;
  let paintedAt = -Infinity;
  return {
    update(seconds) {
      if (Math.abs(seconds - paintedAt) < REPAINT_SECONDS) return;
      const before = picture;
      picture = painter.fromScene(skyScene, SKY_LIGHT_BLUR);
      scene.environment = picture.texture;
      before?.dispose();
      paintedAt = seconds;
    },
    dispose() {
      picture?.dispose();
      painter.dispose();
      disposeScene(skyScene);
    },
  };
}
