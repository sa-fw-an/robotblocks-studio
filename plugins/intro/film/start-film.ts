import * as THREE from 'three';
import { STILL_AT } from '../film-times';
import { cameraAt, exposureAt, fieldOfViewFor, sunAt } from './camera-path';
import { disposeScene } from './dispose-scene';
import { updateLogo } from './logo-flight';
import { makeLogo } from './logo-shape';
import { makePicture } from './picture';
import type { Picture } from './picture';
import { makeSkyLight } from './sky';
import { buildStory, updateStory, updateWindows } from './story';
import { makeTitle, updateTitle } from './title';
import type { Title } from './title';
import { walkAt } from './turtle-walk';
import { buildWorld } from './world';
import { updateWorld } from './world-update';

const NEAR = 0.5;
const FAR = 5000;
// Moments the film draws once, out of sight, before it plays: between them every part of the world shows.
const WARM_UP_MOMENTS = [0, 4.4, 8.6, 10.8, 13, 17.2, 20];

/** The words the film paints into its world: the blocks' labels and the title's two lines. */
export type FilmWords = { blockLabels: readonly string[]; titleLines: readonly string[] };

/** A playing film. `titleReady` settles once the 3D title is in; `stop` frees everything the film holds. */
export type Film = { titleReady: Promise<void>; stop: () => void };

function makeRenderer(host: HTMLElement): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({ powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.append(renderer.domElement);
  return renderer;
}

// The picture fills the host, and the camera sees the same shape.
function fitToHost(host: HTMLElement, picture: Picture, camera: THREE.PerspectiveCamera): void {
  picture.resize(host.clientWidth, host.clientHeight);
  camera.aspect = host.clientWidth / host.clientHeight;
  camera.fov = fieldOfViewFor(camera.aspect);
  camera.updateProjectionMatrix();
}

type Stage = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  picture: Picture;
  draw: (seconds: number) => void;
  dispose: () => void;
};

function makeStage(host: HTMLElement, words: FilmWords, title: { current?: Title }): Stage {
  const renderer = makeRenderer(host);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fieldOfViewFor(1), 1, NEAR, FAR);
  // The title and the logo ride in front of the camera, so the camera joins the scene.
  scene.add(camera);
  const world = buildWorld(scene);
  const skyLight = makeSkyLight(renderer, scene, world.air);
  const story = buildStory(scene, words.blockLabels);
  const logo = makeLogo();
  logo.logo.visible = false;
  camera.add(logo.logo);
  const picture = makePicture(renderer, scene, camera);
  const turtleAt = (seconds: number) => story.walk.path.getPointAt(walkAt(seconds));
  const draw = (seconds: number) => {
    renderer.toneMappingExposure = exposureAt(seconds);
    updateWorld(world, seconds, sunAt(seconds));
    skyLight.update(seconds);
    updateStory(story, seconds);
    updateWindows(world.windows, seconds);
    const shot = cameraAt(seconds, turtleAt, camera.aspect);
    camera.position.copy(shot.pos);
    camera.lookAt(shot.look);
    if (title.current !== undefined) {
      updateTitle(title.current, camera, seconds);
      updateLogo(logo, camera, title.current.width, seconds);
    }
    picture.draw();
  };
  const dispose = () => {
    skyLight.dispose();
    picture.dispose();
    disposeScene(scene);
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  };
  return { renderer, scene, camera, picture, draw, dispose };
}

// The graphics card builds shaders and takes in shapes the first time they are drawn, which stalls a frame.
// Drawing a few moments first, off-screen parts too, does that work before the film plays.
function warmUp(scene: THREE.Scene, draw: (seconds: number) => void): void {
  const setCulling = (isOn: boolean) => {
    scene.traverse((object) => {
      object.frustumCulled = isOn;
    });
  };
  setCulling(false);
  for (const seconds of WARM_UP_MOMENTS) draw(seconds);
  setCulling(true);
}

// Plays the film from now, a frame each time the page paints. Returns a way to stop it.
function play({ draw, picture }: Stage): () => void {
  const startedAt = performance.now();
  let frame = 0;
  let before = startedAt;
  const tick = () => {
    const now = performance.now();
    picture.judge(now - before);
    before = now;
    draw((now - startedAt) / 1000);
    frame = requestAnimationFrame(tick);
  };
  tick();
  return () => {
    cancelAnimationFrame(frame);
  };
}

/** Starts the film in `host`. With `isStill` it draws only its last frame, without the 3D title: the page shows
    its own. Throws if the browser has no 3D (WebGL). */
export function startFilm(host: HTMLElement, words: FilmWords, isStill: boolean): Film {
  const title: { current?: Title } = {};
  const stage = makeStage(host, words, title);
  const { renderer, scene, camera, picture, draw } = stage;
  let isStopped = false;
  const resize = () => {
    fitToHost(host, picture, camera);
    // A new size clears the canvas, and a still film has no next frame to fill it again.
    if (isStill) draw(STILL_AT);
  };
  const titleReady = isStill
    ? Promise.resolve()
    : makeTitle(words.titleLines).then((made) => {
        // The film may have stopped while the font loaded.
        if (isStopped) {
          disposeScene(made.group);
          return;
        }
        title.current = made;
        camera.add(made.group);
        // Build the letters' shaders now, not on the frame they first show.
        renderer.compile(made.group, camera, scene);
      });
  resize();
  window.addEventListener('resize', resize);
  if (!isStill) warmUp(scene, draw);
  const stopPlaying = isStill ? () => undefined : play(stage);
  return {
    titleReady,
    stop() {
      isStopped = true;
      stopPlaying();
      window.removeEventListener('resize', resize);
      stage.dispose();
    },
  };
}
