import * as THREE from 'three';
import { LIGHTS } from '../colors';
import { easeOut, progress } from './easing';
import { groundHeight } from './land';
import { blockCenter, makeStoryStack, STACK_HEIGHT, updateStoryStack } from './story-blocks';
import type { StoryStack } from './story-blocks';
import { makeTurtle } from './turtle-model';
import { makeWalk, makeWayHome, placeTurtle } from './turtle-walk';
import type { WalkingTurtle } from './turtle-walk';

const STACK_LEFT = -3;
const RING_SECONDS = 1.2;
const NOTE_SECONDS = 1.8;
const WINDOWS_LIGHT_AT = 4.3;
const WINDOW_GAP_SECONDS = 0.36;

type Ripple = {
  ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  at: number;
  size: number;
};
type FloatingNote = {
  note: THREE.Group;
  material: THREE.MeshPhysicalMaterial;
  at: number;
  from: THREE.Vector3;
  to: THREE.Vector3;
};

/** The story in the world: the block stack, a ring on the ground and a floating note for each block, and the walk. */
export type Story = StoryStack & { ripples: Ripple[]; notes: FloatingNote[]; walk: WalkingTurtle };

// A ring that spreads over the ground when a block snaps, in the block's colour.
function makeRing(color: string): Ripple['ring'] {
  const material = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 96), material);
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(0.6, groundHeight({ x: 0, z: 0 }) + 0.06, 0.6);
  return ring;
}

// A music note that floats up out of a block: a round head and a stem.
function makeNote(color: string): { note: THREE.Group; material: THREE.MeshPhysicalMaterial } {
  const material = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.4,
    clearcoat: 0.5,
    transparent: true,
    opacity: 0,
  });
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 16), material);
  head.scale.set(1.25, 0.9, 0.7);
  head.rotation.z = 0.35;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.9, 10), material);
  stem.position.set(0.44, 0.95, 0);
  const note = new THREE.Group();
  note.add(head, stem);
  return { note, material };
}

function makeNotes(story: StoryStack): FloatingNote[] {
  story.stack.updateMatrixWorld(true);
  return story.blocks
    .filter((block) => !block.isDrum)
    .map((block, i) => {
      const from = blockCenter(story, block);
      const to = from.clone().add(new THREE.Vector3(-5 - i * 1.6, 8 + i * 0.8, -2));
      return { ...makeNote(block.colors.fill), at: block.snapAt, from, to };
    });
}

function makeWalkingTurtle(): WalkingTurtle {
  const walk = makeWalk();
  // A warm light that stays with the turtle, so it reads clearly from the moment it wakes.
  const key = new THREE.PointLight(LIGHTS.turtleKey, 0, 16, 1.6);
  return { ...walk, wayHome: makeWayHome(walk.path.getPointAt(1)), model: makeTurtle(), key };
}

/** Builds the story into `scene`, with the blocks' words in `labels`. */
export function buildStory(scene: THREE.Scene, labels: readonly string[]): Story {
  const stack = makeStoryStack(STACK_LEFT, groundHeight({ x: 0, z: 0 }) + STACK_HEIGHT, labels);
  const ripples = stack.blocks.map((block) => ({
    ring: makeRing(block.colors.fill),
    at: block.snapAt,
    size: block.isDrum ? 14 : 7,
  }));
  const notes = makeNotes(stack);
  const walk = makeWalkingTurtle();
  scene.add(
    stack.stack,
    ...ripples.map((ripple) => ripple.ring),
    ...notes.map((item) => item.note),
  );
  scene.add(...walk.lines.map((item) => item.line), walk.model.turtle, walk.key);
  return { ...stack, ripples, notes, walk };
}

function updateRipples(ripples: Ripple[], seconds: number): void {
  for (const { ring, at, size } of ripples) {
    const spread = progress(seconds, at, RING_SECONDS);
    ring.visible = spread > 0 && spread < 1;
    ring.scale.setScalar(1.5 + size * easeOut(spread));
    ring.material.opacity = 0.85 * (1 - spread);
  }
}

function updateNotes(notes: FloatingNote[], seconds: number): void {
  for (const { note, material, at, from, to } of notes) {
    const rise = progress(seconds, at, NOTE_SECONDS);
    note.visible = rise > 0 && rise < 1;
    note.position.lerpVectors(from, to, easeOut(rise));
    note.rotation.z = 0.25 * Math.sin(rise * Math.PI);
    material.opacity = Math.min(1, rise * 6) * (1 - progress(rise, 0.6, 0.4));
  }
}

/** The town's windows light up one by one once the first block snaps. */
export function updateWindows(windows: THREE.MeshStandardMaterial[], seconds: number): void {
  windows.forEach((glass, i) => {
    glass.emissiveIntensity =
      2.4 * easeOut(progress(seconds, WINDOWS_LIGHT_AT + i * WINDOW_GAP_SECONDS, 0.5));
  });
}

/** Moves the story for one moment of the film. */
export function updateStory(story: Story, seconds: number): void {
  updateStoryStack(story, seconds);
  updateRipples(story.ripples, seconds);
  updateNotes(story.notes, seconds);
  placeTurtle(story.walk, seconds);
}
