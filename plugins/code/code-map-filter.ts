import type { CodeMap, MapNode } from './code-map';

/** The part of the map around a search: the stacks and missing actions whose shown name holds the words, and the stacks they call or are called by. */
export function filterCodeMap(
  map: CodeMap,
  search: string,
  nameOf: (node: MapNode) => string,
): CodeMap {
  const words = search.trim().toLowerCase();
  if (words === '') return map;
  const isFound = (name: string) => name.toLowerCase().includes(words);
  const found = new Set(map.nodes.filter((node) => isFound(nameOf(node))).map(({ top }) => top));
  const calls = map.calls.filter(
    ({ from, to, name }) => found.has(from) || (to === undefined ? isFound(name) : found.has(to)),
  );
  const linked = new Set(calls.flatMap(({ from, to }) => [from, to]));
  return {
    nodes: map.nodes.filter(({ top }) => found.has(top) || linked.has(top)),
    calls,
    dynamicCallers: map.dynamicCallers,
  };
}
