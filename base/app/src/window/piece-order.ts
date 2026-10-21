import type { Registry } from '@rbs/kernel';
import type { PieceDefinition, PieceSpace } from '@rbs/plugin-api';

/** A plugin's piece with its full name, like `sea.depth`, and the plugin that added it. */
export type PlacedPiece = { fullName: string; plugin: string; piece: PieceDefinition };

function pluginOf(fullName: string): string {
  return fullName.split('.')[0] ?? fullName;
}

/** The pieces in one space: by `order`, then plugin load order, then full name (09 §3.2). */
export function listPieces(registry: Pick<Registry, 'pieces'>, space: PieceSpace): PlacedPiece[] {
  const loadOrder: string[] = [];
  const placed: PlacedPiece[] = [];
  // The registry adds plugins in load order, so the first time a plugin shows up gives its place.
  for (const [fullName, piece] of registry.pieces) {
    const plugin = pluginOf(fullName);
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
