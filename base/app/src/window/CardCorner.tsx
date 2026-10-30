import type { ReactNode } from 'react';
import { isRightToLeft } from '../reading-direction';
import type { CardMoves, PlaceChange } from './use-card-moves';

// Right to left, the corner sits bottom-left, so the card grows to the left (09 §9.5).
// A card with a height of its own grows taller too; the stage's height follows its width.
function growFromCorner(isLeftwards: boolean): PlaceChange {
  return (start, moveX, moveY) => {
    const wider = isLeftwards
      ? { x: start.x + moveX, width: start.width - moveX }
      : { width: start.width + moveX };
    const taller = start.height === undefined ? {} : { height: start.height + moveY };
    return { ...start, ...wider, ...taller };
  };
}

/** A card's resize corner. Pointer only: with the keyboard, Shift and arrow keys on the title resize the card (09 §4.1). */
export function CardCorner({ moves }: { moves: CardMoves }): ReactNode {
  return (
    <div
      className="rbs-card-resize"
      aria-hidden="true"
      onPointerDown={(event) => {
        moves.followPointer(event, growFromCorner(isRightToLeft(event.currentTarget)));
      }}
    />
  );
}
