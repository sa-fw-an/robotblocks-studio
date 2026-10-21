import { isList } from '@rbs/plugin-api';
import type { BlockId, Project, ProjectBlock, ProjectSlotValue, Stack } from '@rbs/plugin-api';
import { markStack } from './links';
import { pluginNameOf } from './placeholders';
import type { ProgramSetup } from './program-setup';
import { writeProjectFile } from './write-project-file';

/** The field that tells fragment text from any other text on the clipboard (05 §10). */
export const FRAGMENT_MARKER = 'robotblocksFragment';

/** The id of the asset a file slot value points to, if it is one (05 §3.4). */
export function assetIdOf(value: ProjectSlotValue): string | undefined {
  if (typeof value !== 'object' || value === null || isList(value)) return undefined;
  if (!('asset' in value)) return undefined;
  return typeof value.asset === 'string' ? value.asset : undefined;
}

function usedAssetIds(blocks: readonly ProjectBlock[]): Set<string> {
  const values = blocks.flatMap((block) => Object.values(block.slots ?? {}));
  const items = values.flatMap((value) => (isList(value) ? value : [value]));
  return new Set(items.flatMap((item) => assetIdOf(item) ?? []));
}

// A block that tops a stack keeps the stack's place; any other block starts at 0, 0.
function stackFor(project: Project, top: BlockId): Stack {
  const stack = project.stacks.find((candidate) => candidate.top === top);
  return { top, x: stack?.x ?? 0, y: stack?.y ?? 0 };
}

function copiedBlocks(project: Project, topIds: readonly BlockId[]): Project['blocks'] {
  const reached = new Set<BlockId>();
  for (const top of topIds) markStack(project, top, reached);
  const blocks: Project['blocks'] = {};
  for (const id of reached) {
    const block = project.blocks[id];
    if (block !== undefined) blocks[id] = block;
  }
  return blocks;
}

/** Copies each block with everything below and inside it as fragment text, without settings, plugin data or asset bytes (05 §10). */
export function copyBlocks(
  project: Project,
  topIds: readonly BlockId[],
  setup: ProgramSetup,
): string {
  const blocks = copiedBlocks(project, topIds);
  const assetIds = usedAssetIds(Object.values(blocks));
  const pluginNames = new Set(Object.values(blocks).map((block) => pluginNameOf(block.name)));
  // Saved versions travel with the blocks, so a missing or newer plugin's blocks paste as placeholders (05 §9).
  const fragment = {
    ...project,
    plugins: project.plugins.filter((entry) => pluginNames.has(entry.name)),
    settings: {},
    pluginData: {},
    assets: project.assets.filter((asset) => assetIds.has(asset.id)),
    stacks: topIds.map((top) => stackFor(project, top)),
    blocks,
    [FRAGMENT_MARKER]: 1,
  };
  return writeProjectFile(fragment, setup);
}
