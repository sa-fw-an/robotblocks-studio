import { pluginIcon } from '@rbs/plugin-api';
import type { MenuItem } from '../menu';
import type { PlacedPiece } from './piece-order';
import type { PieceParts } from './PieceView';

/** The menu items for plugin pieces, each with its piece's label, icon and `act`, in the order given. */
export function listPieceItems(pieces: PlacedPiece[], parts: PieceParts): MenuItem[] {
  return pieces.map(({ plugin, piece }) => ({
    words: parts.findText(piece.label),
    icon: pluginIcon(piece.icon),
    act: () => {
      piece.act?.(parts.kernel.apiFor(plugin));
    },
  }));
}
