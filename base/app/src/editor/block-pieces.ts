import type { BlockId } from '@rbs/plugin-api';
import type { BlockBox, Piece } from './layout-types';

/** A piece a block used while it was laid out: a block in one of its mouths or slots. */
export type HeldPiece = { id: BlockId; isInSlot: boolean; piece: Piece };

/** A piece and what it was made from: its block's data and the pieces of the blocks it holds. */
export type SavedPiece = {
  data: string;
  isInSlot: boolean;
  held: readonly HeldPiece[];
  piece: Piece;
};

/** The pieces from the last layout, and the ones this layout uses. Only used pieces are kept, so removed blocks are forgotten. */
export type PieceCache = { last: Map<BlockId, SavedPiece>; next: Map<BlockId, SavedPiece> };

export function makePieceCache(): PieceCache {
  return { last: new Map(), next: new Map() };
}

/** Starts a new layout: what this layout used becomes what the next one can reuse. */
export function turnPieceCache(cache: PieceCache): void {
  cache.last = cache.next;
  cache.next = new Map();
}

/** A box from a piece, moved to where its block sits now. */
export function moveBox(box: BlockBox, place: { x: number; y: number; depth: number }): BlockBox {
  const { x, y } = place;
  return {
    ...box,
    x: box.x + x,
    y: box.y + y,
    depth: box.depth + place.depth,
    labelY: box.labelY + y,
    slots: box.slots.map((slot) => ({ ...slot, x: slot.x + x, y: slot.y + y })),
    mouths: box.mouths.map((mouth) => ({
      ...mouth,
      x: mouth.x + x,
      y: mouth.y + y,
      labelY: mouth.labelY + y,
    })),
  };
}

/** True when both lists hold the very same pieces, in the same order. */
export function isSamePieces(first: readonly Piece[], second: readonly Piece[]): boolean {
  return first.length === second.length && first.every((piece, index) => piece === second[index]);
}
