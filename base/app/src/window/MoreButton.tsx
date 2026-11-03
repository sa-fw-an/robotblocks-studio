import type { ReactNode } from 'react';
import { pluginIcon } from '@rbs/plugin-api';
import type { PieceParts } from './PieceView';
import type { MenuItem } from '../menu';
import { MenuButton } from './MenuButton';
import type { PlacedPiece } from './piece-order';

type MoreButtonProps = {
  parts: PieceParts;
  // The pieces that don't fit, in toolbar order. Each has an `act`, the same one its own button does.
  moved: PlacedPiece[];
};

function listItems({ parts, moved }: MoreButtonProps): MenuItem[] {
  return moved.map(({ plugin, piece }) => ({
    words: parts.findText(piece.label),
    icon: pluginIcon(piece.icon),
    act: () => {
      piece.act?.(parts.kernel.apiFor(plugin));
    },
  }));
}

/** The toolbar's More (⋯) button and its menu of the plugin pieces that don't fit (09 §3.2). */
export function MoreButton(props: MoreButtonProps): ReactNode {
  return (
    <MenuButton icon="more" label={props.parts.findText('window.more')} items={listItems(props)} />
  );
}
