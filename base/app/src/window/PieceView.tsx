import type { Kernel } from '@rbs/kernel';
import type { ReactNode } from 'react';
import { IconButton, pluginIcon } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import { PieceBoundary } from './PieceBoundary';
import type { PlacedPiece } from './piece-order';

/** What every window part that shows plugin pieces needs. */
export type PieceParts = { kernel: Pick<Kernel, 'apiFor'>; findText: FindText };

type PieceViewProps = { placed: PlacedPiece; parts: PieceParts; isMoved?: boolean };

/** One plugin piece. Its view gets its own plugin's `api` and nothing else (09 §3.1). A piece with `act` gets
    its toolbar button from the base, unless the button moved into More; its view stays either way. */
export function PieceView({ placed, parts, isMoved = false }: PieceViewProps): ReactNode {
  const { act, icon, label, view: View } = placed.piece;
  const api = parts.kernel.apiFor(placed.plugin);
  return (
    <PieceBoundary failedLabel={parts.findText('window.pieceFailed')}>
      {act !== undefined && !isMoved && (
        <IconButton
          icon={pluginIcon(icon)}
          label={parts.findText(label)}
          onClick={() => {
            act(api);
          }}
        />
      )}
      {View !== undefined && <View api={api} />}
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
      view: <PieceView placed={placed} parts={parts} isMoved={moved.includes(placed.fullName)} />,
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
