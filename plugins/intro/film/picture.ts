import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

// More pixels than this drop frames on a laptop with a sharp screen, and the film looks the same.
const MAX_PIXEL_RATIO = 1.1;
const SMOOTH_EDGES = 4;
// The brightest spots, like the low sun and lit windows, spread a little light round them, as in a camera.
const GLARE = { strength: 0.16, radius: 0.6, from: 0.92 };
// A slow computer shows in the first second: past these times for a usual frame the film drops the glare and the extra pixels,
// and on a computer without a graphics card most of its pixels and the shadows too.
const JUDGE_AFTER_MS = 1000;
const FEWEST_FRAMES = 8;
const SLOW_FRAME_MS = 26;
const VERY_SLOW_FRAME_MS = 70;
const FEWEST_PIXELS = 0.4;

/** Draws the scene as a finished picture. */
export type Picture = {
  draw: () => void;
  resize: (width: number, height: number) => void;
  // Tells the picture how long the last frame took, so a slow computer gets a lighter film.
  judge: (frameMs: number) => void;
  dispose: () => void;
};

// The steps from the 3D scene to the finished picture: draw it, add the glare, then fit its light to the screen.
function makeComposer(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    samples: SMOOTH_EDGES,
  });
  const composer = new EffectComposer(renderer, target);
  const glare = new UnrealBloomPass(
    new THREE.Vector2(1, 1),
    GLARE.strength,
    GLARE.radius,
    GLARE.from,
  );
  const output = new OutputPass();
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(glare);
  composer.addPass(output);
  return { composer, glare, output };
}

/** Makes the picture of `scene` seen by `camera`. */
export function makePicture(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
): Picture {
  const { composer, glare, output } = makeComposer(renderer, scene, camera);
  const frames: number[] = [];
  let total = 0;
  let isJudged = false;
  return {
    draw() {
      composer.render();
    },
    resize(width, height) {
      renderer.setSize(width, height);
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(width, height);
    },
    judge(frameMs) {
      if (isJudged) return;
      frames.push(frameMs);
      total += frameMs;
      if (total < JUDGE_AFTER_MS || frames.length < FEWEST_FRAMES) return;
      isJudged = true;
      // The middle frame, not the average, so one pause, like a hidden tab, does not count.
      const usual =
        frames.toSorted((first, second) => first - second)[Math.floor(frames.length / 2)] ?? 0;
      if (usual < SLOW_FRAME_MS) return;
      const isVerySlow = usual > VERY_SLOW_FRAME_MS;
      glare.enabled = false;
      renderer.shadowMap.autoUpdate = !isVerySlow;
      renderer.setPixelRatio(isVerySlow ? FEWEST_PIXELS : 1);
      composer.setPixelRatio(renderer.getPixelRatio());
    },
    dispose() {
      glare.dispose();
      output.dispose();
      composer.dispose();
    },
  };
}
