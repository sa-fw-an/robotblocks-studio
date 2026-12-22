import { pluginIcon } from '@rbs/plugin-api';
import type { MenuItem } from '../menu';
import type { PlacedPiece } from './piece-order';
import type { PieceParts } from './PieceView';

/** Plugin pieces as menu items. Each does its piece's `act`, the same one its own button would. */
export function pieceMenuItems(pieces: readonly PlacedPiece[], parts: PieceParts): MenuItem[] {
  return pieces.map(({ plugin, piece }) => ({
    words: parts.findText(piece.label),
    icon: pluginIcon(piece.icon),
    act: () => {
      piece.act?.(parts.kernel.apiFor(plugin));
    },
  }));
}
