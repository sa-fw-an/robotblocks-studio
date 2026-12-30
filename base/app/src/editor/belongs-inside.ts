import type { BlockId, Project } from '@rbs/plugin-api';
import type { BlockRegistry } from './moving-blocks';
import { findPlaces, findStackTop } from './project-places';
import type { Places } from './project-places';

// The full names of every block whose mouth this block sits in, however deep.
function listNamesAround(project: Project, places: Places, id: BlockId): string[] {
  const names: string[] = [];
  let place = places.get(id);
  while (place !== undefined && place.kind !== 'newStack' && place.kind !== 'aboveStack') {
    const holder = project.blocks[place.block];
    if (place.kind === 'mouth' && holder !== undefined) names.push(holder.name);
    place = places.get(place.block);
  }
  return names;
}

// An action may be called from the right place, and a tool block reads its blocks as they are, so blocks in one get no warning.
function isInActionOrTool(
  project: Project,
  registry: BlockRegistry,
  places: Places,
  id: BlockId,
): boolean {
  const top = project.blocks[findStackTop(places, id)];
  const definition = top === undefined ? undefined : registry.blocks.get(top.name);
  if (definition?.shape !== 'start') return false;
  return definition.trigger === 'call' || definition.trigger === 'tool';
}

/** Blocks with a "belongs inside" hint that sit outside every block they belong in. They snap anyway, with a warning. */
export function listMisplacedBlocks(project: Project, registry: BlockRegistry): Set<BlockId> {
  const places = findPlaces(project);
  const misplaced = new Set<BlockId>();
  for (const [id, block] of Object.entries(project.blocks)) {
    const hints = registry.blocks.get(block.name)?.belongsInside ?? [];
    if (hints.length === 0) continue;
    const isInside = listNamesAround(project, places, id).some((name) => hints.includes(name));
    if (!isInside && !isInActionOrTool(project, registry, places, id)) misplaced.add(id);
  }
  return misplaced;
}
