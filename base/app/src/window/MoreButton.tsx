import type { ReactNode } from 'react';
import type { PieceParts } from './PieceView';
import { MenuButton } from './MenuButton';
import { pieceMenuItems } from './piece-menu-items';
import type { PlacedPiece } from './piece-order';

type MoreButtonProps = {
  parts: PieceParts;
  // The pieces that don't fit, in toolbar order. Each has an `act`, the same one its own button does.
  moved: PlacedPiece[];
};

/** The toolbar's More (⋯) button and its menu of the plugin pieces that don't fit. */
export function MoreButton({ parts, moved }: MoreButtonProps): ReactNode {
  return (
    <MenuButton
      icon="more"
      label={parts.findText('window.more')}
      items={pieceMenuItems(moved, parts)}
    />
  );
}
