import type { BlockId } from '@rbs/plugin-api';
import type { CodeMap } from './code-map';

/** Where one box of the map goes: its layer from the top, and its place in that layer. */
type MapPlace = { layer: number; place: number };

/** A box of the map: a stack, or an action name that is called but never made. */
export type MapBox = {
  key: string;
  top: BlockId | undefined;
  name: string;
  isAction: boolean;
  spot: MapPlace;
};

// Stacks nobody calls, and every stack that isn't an action, start at the top.
function topStacks(map: CodeMap): BlockId[] {
  const called = new Set(map.calls.flatMap((call) => (call.to === undefined ? [] : [call.to])));
  return map.nodes
    .filter((node) => !node.isAction || !called.has(node.top))
    .map((node) => node.top);
}

// A stack's layer is one below the first stack found calling it.
function findLayers(map: CodeMap): Map<BlockId, number> {
  const waiting = topStacks(map);
  const layers = new Map(waiting.map((top) => [top, 0]));
  for (let index = 0; index < waiting.length; index++) {
    const from = waiting[index] ?? '';
    const below = (layers.get(from) ?? 0) + 1;
    for (const { from: caller, to } of map.calls) {
      if (caller !== from || to === undefined || layers.has(to)) continue;
      layers.set(to, below);
      waiting.push(to);
    }
  }
  // An action only reached from itself, or from other such actions, sits one layer down.
  for (const node of map.nodes) if (!layers.has(node.top)) layers.set(node.top, 1);
  return layers;
}

/** Lays the map out in layers: callers above the actions they call, and missing actions in a layer of their own below. */
export function layOutCodeMap(map: CodeMap): MapBox[] {
  const layers = findLayers(map);
  const counts = new Map<number, number>();
  const spotIn = (layer: number): MapPlace => {
    const place = counts.get(layer) ?? 0;
    counts.set(layer, place + 1);
    return { layer, place };
  };
  const boxes: MapBox[] = map.nodes.map((node) => ({
    key: node.top,
    top: node.top,
    name: node.name,
    isAction: node.isAction,
    spot: spotIn(layers.get(node.top) ?? 0),
  }));
  const missingLayer = Math.max(0, ...layers.values()) + 1;
  const missingNames = new Set(
    map.calls.filter((call) => call.to === undefined).map((call) => call.name),
  );
  for (const name of missingNames) {
    boxes.push({
      key: `missing:${name}`,
      top: undefined,
      name,
      isAction: true,
      spot: spotIn(missingLayer),
    });
  }
  return boxes;
}
