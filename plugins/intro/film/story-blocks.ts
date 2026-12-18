import * as THREE from 'three';
import {
  ARM_WIDTH,
  drawOutline,
  END_POINT_DEPTH,
  FOOT_HEIGHT,
  ROW_HEIGHT,
  START_CAP_HEIGHT,
} from '@rbs/plugin-api';
import { STORY_BLOCKS } from '../film-times';
import type { StoryBlock } from '../film-times';
import { blockBody, BLOCK_DEPTH, bodyWidth, labelPlane } from './block-body';
import { easeOut, progress } from './easing';

/** How a block unit maps to the 3D world. */
const UNIT = 1.7 / ROW_HEIGHT;
const INNER_COUNT = STORY_BLOCKS.length - 1;
/** How tall the finished stack is, in world units. */
export const STACK_HEIGHT =
  (START_CAP_HEIGHT + ROW_HEIGHT + INNER_COUNT * ROW_HEIGHT + FOOT_HEIGHT + END_POINT_DEPTH) * UNIT;

// A block comes down beside the stack, clear of every other block, then slides left into the mouth.
// Start's mouth opens to the right, so nothing is ever in the way. Sizes are in block units.
const SIDE = 150;
const FALL = 320;
const FALL_SECONDS = 0.62;
const SLIDE_SECONDS = 0.22;
const GROW_SECONDS = 0.16;
// Start's mouth grows a row at a time, in this many steps; each in-between size is built once, up front.
const GROW_STEPS = 4;

/** One block of the story in the 3D world. Start has one body for each size of its mouth. */
export type PlacedBlock = StoryBlock & {
  index: number;
  width: number;
  group: THREE.Group;
  bodies: THREE.Group[];
  slot: { x: number; y: number };
};

/** The story's stack and its blocks. */
export type StoryStack = { stack: THREE.Group; blocks: PlacedBlock[] };

function commandOutline(width: number): string {
  return drawOutline({
    shape: 'command',
    bodyWidth: width,
    height: ROW_HEIGHT,
    sockets: [],
    mouths: [],
  });
}

// Start, with a mouth `rows` rows tall, a foot and a point underneath.
function startOutline(width: number, rows: number): string {
  const mouthTop = START_CAP_HEIGHT + ROW_HEIGHT;
  const mouthBottom = mouthTop + rows * ROW_HEIGHT;
  const height = mouthBottom + FOOT_HEIGHT + END_POINT_DEPTH;
  return drawOutline({
    shape: 'start',
    bodyWidth: width,
    height,
    sockets: [],
    mouths: [{ top: mouthTop, bottom: mouthBottom }],
  });
}

function startBodies(width: number, block: StoryBlock): THREE.Group[] {
  return Array.from({ length: (INNER_COUNT - 1) * GROW_STEPS + 1 }, (_unused, step) => {
    const body = blockBody(startOutline(width, 1 + step / GROW_STEPS), block.colors);
    body.visible = false;
    return body;
  });
}

function placeBlock(block: StoryBlock, index: number, label: string): PlacedBlock {
  const width = bodyWidth(label);
  const isStart = index === 0;
  const bodies = isStart
    ? startBodies(width, block)
    : [blockBody(commandOutline(width), block.colors)];
  const group = new THREE.Group();
  group.add(...bodies, labelPlane(label, width, isStart ? START_CAP_HEIGHT : 0));
  const slot = isStart
    ? { x: 0, y: 0 }
    : { x: ARM_WIDTH, y: START_CAP_HEIGHT + index * ROW_HEIGHT };
  group.position.set(slot.x, slot.y, 0);
  return { ...block, index, width, group, bodies, slot };
}

/** Builds the story stack with the blocks' words in `labels`. `top` is where Start's cap ends up in the world. */
export function makeStoryStack(left: number, top: number, labels: readonly string[]): StoryStack {
  const stack = new THREE.Group();
  stack.position.set(left, top, 0);
  // The app draws blocks with y pointing down, so the stack is flipped upright.
  stack.scale.set(UNIT, -UNIT, UNIT);
  const blocks = STORY_BLOCKS.map((block, i) => placeBlock(block, i, labels[i] ?? ''));
  stack.add(...blocks.map((block) => block.group));
  return { stack, blocks };
}

/** Where a block's middle is in the world, for notes and rings to start from. */
export function blockCenter(story: StoryStack, block: PlacedBlock): THREE.Vector3 {
  const top = block.slot.y + (block.index === 0 ? START_CAP_HEIGHT : 0);
  const local = new THREE.Vector3(
    block.slot.x + block.width / 2,
    top + ROW_HEIGHT / 2,
    BLOCK_DEPTH,
  );
  return story.stack.localToWorld(local);
}

// How many rows Start's mouth has: it grows just before each new block slides in.
function mouthRows(seconds: number): number {
  const grown = STORY_BLOCKS.slice(2).reduce((rows, block) => {
    const growAt = block.snapAt - SLIDE_SECONDS - GROW_SECONDS;
    return rows + easeOut(progress(seconds, growAt, GROW_SECONDS));
  }, 1);
  return Math.min(INNER_COUNT, grown);
}

function moveBlock(block: PlacedBlock, seconds: number): void {
  const isStart = block.index === 0;
  const slideStart = isStart ? block.snapAt : block.snapAt - SLIDE_SECONDS;
  const fallStart = slideStart - FALL_SECONDS;
  const fall = progress(seconds, fallStart, FALL_SECONDS);
  const slide = isStart ? 1 : easeOut(progress(seconds, slideStart, SLIDE_SECONDS));
  const settle = Math.sin(Math.PI * progress(seconds, block.snapAt, 0.2));
  block.group.visible = seconds >= fallStart;
  block.group.position.x = block.slot.x + SIDE * (1 - slide);
  block.group.position.y = block.slot.y - FALL * (1 - fall * fall) + 1.2 * settle;
  block.group.scale.set(1 + 0.02 * settle, 1 - 0.04 * settle, 1);
}

/** Moves every block for one moment. Start drops straight into place; the others come down beside it,
    then slide in and lock at their snap time. */
export function updateStoryStack(story: StoryStack, seconds: number): void {
  story.blocks.forEach((block) => {
    moveBlock(block, seconds);
  });
  const shown = Math.round((mouthRows(seconds) - 1) * GROW_STEPS);
  story.blocks[0]?.bodies.forEach((body, i) => {
    body.visible = i === shown;
  });
}
