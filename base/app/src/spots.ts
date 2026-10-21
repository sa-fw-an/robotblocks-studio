import type { BlockId } from '@rbs/plugin-api';

/** A place where moving blocks can go, by drag or by keyboard move mode. Dropping on one is one edit step (08 §6.2, §13.3). */
export type Spot =
  // Under this block. Between two blocks, the lower ones move down.
  | { kind: 'next'; block: BlockId }
  | { kind: 'mouth'; block: BlockId; mouth: string }
  // `index` picks one item of a slot that grows (04 §5.5).
  | { kind: 'slot'; block: BlockId; slot: string; index?: number }
  // Above the top of this stack; a moving Start takes the stack into its mouth.
  | { kind: 'aboveStack'; top: BlockId }
  | { kind: 'newStack'; x: number; y: number };
