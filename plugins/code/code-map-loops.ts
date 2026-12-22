import type { BlockId } from '@rbs/plugin-api';
import type { CodeMap, MapCall, MapNode } from './code-map';

// Every stack reached from this one by one call or more. It holds the stack itself only when the calls come back to it.
function listReached(map: CodeMap, from: BlockId): Set<BlockId> {
  const reached = new Set<BlockId>();
  const waiting = [from];
  for (let caller = waiting.pop(); caller !== undefined; caller = waiting.pop()) {
    for (const { from: callFrom, to } of map.calls) {
      if (callFrom !== caller || to === undefined || reached.has(to)) continue;
      reached.add(to);
      waiting.push(to);
    }
  }
  return reached;
}

/** The actions that call themselves, each with the other actions on the way back to it: none when it calls itself directly. */
export type Loops = ReadonlyMap<BlockId, readonly MapNode[]>;

/** Finds the actions that call themselves, directly or through others. */
export function findLoops(map: CodeMap): Loops {
  const reached = new Map(map.nodes.map(({ top }) => [top, listReached(map, top)]));
  const looping = map.nodes.filter(({ top }) => reached.get(top)?.has(top) === true);
  return new Map(
    looping.map(({ top }) => {
      const others = looping.filter(
        (other) =>
          other.top !== top &&
          reached.get(top)?.has(other.top) === true &&
          reached.get(other.top)?.has(top) === true,
      );
      return [top, others];
    }),
  );
}

/** Whether a call is part of a loop: it goes from an action back to itself, or to another in the same loop. */
export function isLoopCall(loops: Loops, { from, to }: MapCall): boolean {
  const others = loops.get(from);
  if (others === undefined || to === undefined) return false;
  return from === to || others.some(({ top }) => top === to);
}
