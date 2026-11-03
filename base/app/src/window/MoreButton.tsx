import type { ReactNode } from 'react';
import { pluginIcon } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import type { MenuItem } from '../menu';
import { MenuButton } from './MenuButton';
import type { PlacedPiece } from './piece-order';

type MoreButtonProps = {
  findText: FindText;
  // The pieces that don't fit, in toolbar order.
  moved: PlacedPiece[];
  // Presses a moved piece's own button, which stays on the page but hidden.
  pressPiece: (fullName: string) => void;
};

function listItems({ findText, moved, pressPiece }: MoreButtonProps): MenuItem[] {
  return moved.map(({ fullName, piece }) => ({
    words: findText(piece.label),
    icon: pluginIcon(piece.icon),
    act: () => {
      pressPiece(fullName);
    },
  }));
}

/** The toolbar's More (⋯) button and its menu of the plugin pieces that don't fit (09 §3.2). */
export function MoreButton(props: MoreButtonProps): ReactNode {
  return <MenuButton icon="more" label={props.findText('window.more')} items={listItems(props)} />;
}
