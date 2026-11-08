import type { BlockId } from '@rbs/plugin-api';

/** A place where moving blocks can go, by drag or by keyboard move mode. Dropping on one is one edit step. */
export type Spot =
  // Under this block. Between two blocks, the lower ones move down.
  | { kind: 'next'; block: BlockId }
  | { kind: 'mouth'; block: BlockId; mouth: string }
  // `index` picks one item of a slot that grows.
  | { kind: 'slot'; block: BlockId; slot: string; index?: number }
  // Above the top of this stack; a moving Start takes the stack into its mouth.
  | { kind: 'aboveStack'; top: BlockId }
  | { kind: 'newStack'; x: number; y: number };
