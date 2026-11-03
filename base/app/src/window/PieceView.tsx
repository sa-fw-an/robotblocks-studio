import type { Kernel } from '@rbs/kernel';
import type { ReactNode } from 'react';
import type { FindText } from '../find-text';
import { PieceBoundary } from './PieceBoundary';
import type { PlacedPiece } from './piece-order';

/** What every window part that shows plugin pieces needs. */
export type PieceParts = { kernel: Pick<Kernel, 'apiFor'>; findText: FindText };

/** One plugin piece. Its view gets its own plugin's `api` and nothing else (09 §3.1). */
export function PieceView({
  placed,
  parts,
}: {
  placed: PlacedPiece;
  parts: PieceParts;
}): ReactNode {
  const View = placed.piece.view;
  return (
    <PieceBoundary failedLabel={parts.findText('window.pieceFailed')}>
      <View api={parts.kernel.apiFor(placed.plugin)} />
    </PieceBoundary>
  );
}

/** One of the base's own items in a space that plugins share, with its order number (09 §3.2). */
export type BuiltInItem = { order: number; name: string; view: ReactNode };

type SharedSpaceProps = {
  builtIns: BuiltInItem[];
  pieces: PlacedPiece[];
  parts: PieceParts;
  // The toolbar's pieces that moved into More, by full name (09 §3.2).
  moved?: readonly string[];
};

/** The base's items and the plugins' pieces in one space, by order number. The base goes first on a tie. */
export function SharedSpaceItems({
  builtIns,
  pieces,
  parts,
  moved = [],
}: SharedSpaceProps): ReactNode {
  const items = [
    ...builtIns.map((item) => ({ order: item.order, key: `base.${item.name}`, view: item.view })),
    ...pieces.map((placed) => ({
      order: placed.piece.order,
      key: placed.fullName,
      view: <PieceView placed={placed} parts={parts} />,
    })),
  ];
  // Sorting keeps the order of equal items, so the base's items stay ahead of a piece with their number.
  items.sort((first, second) => first.order - second.order);
  return items.map((item) => (
    <div
      key={item.key}
      className="rbs-space-item"
      data-rbs-target={item.key}
      data-moved={moved.includes(item.key) ? '' : undefined}
    >
      {item.view}
    </div>
  ));
}
