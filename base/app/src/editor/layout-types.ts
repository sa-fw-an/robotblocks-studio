import type { BlockId, Project, Shape } from '@rbs/plugin-api';
import type { BlockLook } from '../block-looks';
import type { FindText } from '../find-text';
import type { PieceCache } from './block-pieces';
import type { FileFace } from './file-face';
import type { FindSlotType } from './value-fit';

/** Gives the width in px of words at a font size. Text widths are cached by the caller (08 §15). */
export type MeasureText = (text: string, fontSize: number) => number;

/** Everything the layout reads: the project, each block's look, and how wide words are. */
export type LayoutParts = {
  project: Project;
  findLook: (fullName: string) => BlockLook | undefined;
  findSlotType: FindSlotType;
  findText: FindText;
  measureText: MeasureText;
  pieces: PieceCache;
};

/** Where one slot's content sits: a plugged block, or the value box of its typed value (04 §9.1). */
export type SlotBox = {
  slot: string;
  index: number | undefined;
  x: number;
  y: number;
  // The slot's short name, shown beside it when the block has two or more slots (04 §10).
  name: string | undefined;
  plugged: BlockId | undefined;
  // The typed value as words, and the outline of its value box. Unset when a block is plugged in.
  fullText: string;
  boxOutline: string;
  boxWidth: number;
  // Set only on a file slot: an icon, a thumbnail or a name in place of plain words (08 §4.2).
  file: FileFace | undefined;
  // An empty slot: a plugged block left it, and it holds no value until one is picked or plugged in (04 §5.1).
  isEmpty: boolean;
  // The slot of a plain value block: the whole block is its value box (04 §4.4).
  isWholeBlock: boolean;
};

/** The "…3" badge on a collapsed block: its words, and where it sits from the block's left edge (08 §4.4). */
export type HiddenBadge = { words: string; left: number; width: number };

/** One drawn block: where it sits in its stack, its outline, words and slots. */
export type BlockBox = {
  id: BlockId;
  x: number;
  y: number;
  width: number;
  height: number;
  bodyWidth: number;
  shape: Shape;
  // How deep it sits: 1 for the stack's own blocks, one more inside each mouth or slot.
  depth: number;
  label: string;
  labelY: number;
  look: BlockLook | undefined;
  // Set only on a collapsed block.
  hidden: HiddenBadge | undefined;
  outline: string;
  slots: SlotBox[];
  mouths: { mouth: string; x: number; y: number; label: string | undefined; labelY: number }[];
};

/** One block laid out on its own at 0, 0: its size, and its boxes with those of the blocks it holds. */
export type Piece = { width: number; height: number; boxes: readonly BlockBox[] };

/** A stack laid out at 100%: every block's box, relative to the stack's own position. */
export type StackLayout = {
  top: BlockId;
  x: number;
  y: number;
  width: number;
  height: number;
  boxes: BlockBox[];
  // The pieces of the stack's own blocks, so an unchanged stack keeps its layout object (08 §15).
  pieces: readonly Piece[];
};
