import * as THREE from 'three';
import { STILL_AT } from '../film-times';
import { cameraAt, exposureAt, fieldOfViewFor, sunAt } from './camera-path';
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

/** Waits a moment between two pieces of slow work, so the page can answer a press like Skip. It throws once the view
    has gone, which ends the work. */
export type LetPageAnswer = () => Promise<void>;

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
};

async function makeStage(
  renderer: THREE.WebGLRenderer,
  words: FilmWords,
  title: { current?: Title },
  letPageAnswer: LetPageAnswer,
): Promise<Stage> {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fieldOfViewFor(1), 1, NEAR, FAR);
  // The title and the logo ride in front of the camera, so the camera joins the scene.
  scene.add(camera);
  const world = await buildWorld(scene, letPageAnswer);
  const skyLight = makeSkyLight(renderer, scene, world.air);
  await letPageAnswer();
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
  return { renderer, scene, camera, picture, draw };
}

// Giving up the canvas's 3D context frees every shape, material and texture on the graphics card at once.
function freeRenderer(renderer: THREE.WebGLRenderer): void {
  renderer.dispose();
  renderer.forceContextLoss();
  renderer.domElement.remove();
}

// The graphics card builds shaders and takes in shapes the first time they are drawn, which stalls a frame.
// Drawing a few moments first, off-screen parts too, does that work before the film plays.
async function warmUp(
  scene: THREE.Scene,
  draw: (seconds: number) => void,
  letPageAnswer: LetPageAnswer,
): Promise<void> {
  const setCulling = (isOn: boolean) => {
    scene.traverse((object) => {
      object.frustumCulled = isOn;
    });
  };
  setCulling(false);
  for (const seconds of WARM_UP_MOMENTS) {
    await letPageAnswer();
    draw(seconds);
  }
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

// Puts the 3D title in once its font has loaded.
async function addTitle(
  { renderer, scene, camera }: Stage,
  title: { current?: Title },
  titleLines: readonly string[],
  isStopped: () => boolean,
): Promise<void> {
  const made = await makeTitle(titleLines);
  // The film may have stopped while the font loaded.
  if (isStopped()) return;
  title.current = made;
  camera.add(made.group);
  // Build the letters' shaders now, not on the frame they first show.
  renderer.compile(made.group, camera, scene);
}

type FilmWishes = { words: FilmWords; isStill: boolean; letPageAnswer: LetPageAnswer };

// Builds the film, and plays it once it is ready.
async function prepareFilm(
  renderer: THREE.WebGLRenderer,
  host: HTMLElement,
  { words, isStill, letPageAnswer }: FilmWishes,
): Promise<Film> {
  const title: { current?: Title } = {};
  const stage = await makeStage(renderer, words, title, letPageAnswer);
  const { scene, camera, picture, draw } = stage;
  let isStopped = false;
  const resize = () => {
    fitToHost(host, picture, camera);
    // A new size clears the canvas, and a still film has no next frame to fill it again.
    if (isStill) draw(STILL_AT);
  };
  if (!isStill) {
    fitToHost(host, picture, camera);
    await warmUp(scene, draw, letPageAnswer);
  }
  // Only now, as the window may have changed size while the film got ready.
  resize();
  window.addEventListener('resize', resize);
  const titleReady = isStill
    ? Promise.resolve()
    : addTitle(stage, title, words.titleLines, () => isStopped);
  const stopPlaying = isStill ? () => undefined : play(stage);
  return {
    titleReady,
    stop() {
      isStopped = true;
      stopPlaying();
      window.removeEventListener('resize', resize);
      freeRenderer(renderer);
    },
  };
}

/** Starts the film in `host`, and settles once it plays. With `isStill` it draws only its last frame, without the 3D
    title: the page shows its own. Fails if the browser has no 3D (WebGL). */
export async function startFilm(
  host: HTMLElement,
  words: FilmWords,
  isStill: boolean,
  letPageAnswer: LetPageAnswer,
): Promise<Film> {
  const renderer = makeRenderer(host);
  try {
    return await prepareFilm(renderer, host, { words, isStill, letPageAnswer });
  } catch (error) {
    // The film could not be made, or the view has gone: the graphics card keeps nothing of it.
    freeRenderer(renderer);
    throw error;
  }
}
