import type { Registry } from '@rbs/kernel';
import { pluginOfName } from '@rbs/plugin-api';
import type { PieceDefinition, PieceSpace } from '@rbs/plugin-api';

/** A plugin's piece with its full name, like `sea.depth`, and the plugin that added it. */
export type PlacedPiece = { fullName: string; plugin: string; piece: PieceDefinition };

/** The pieces in one space: by `order`, then plugin load order, then full name. */
export function listPieces(registry: Pick<Registry, 'pieces'>, space: PieceSpace): PlacedPiece[] {
  const loadOrder: string[] = [];
  const placed: PlacedPiece[] = [];
  // The registry adds plugins in load order, so the first time a plugin shows up gives its place.
  for (const [fullName, piece] of registry.pieces) {
    const plugin = pluginOfName(fullName);
    if (!loadOrder.includes(plugin)) loadOrder.push(plugin);
    if (piece.space === space) placed.push({ fullName, plugin, piece });
  }
  return placed.sort(
    (first, second) =>
      first.piece.order - second.piece.order ||
      loadOrder.indexOf(first.plugin) - loadOrder.indexOf(second.plugin) ||
      first.fullName.localeCompare(second.fullName),
  );
}
