import type { Project, ProjectBlock } from '@rbs/plugin-api';
import { compareText, sortedBlocks } from './block-order';
import { listProjectPlugins } from './plugin-list';
import type { ProgramSetup } from './program-setup';

const PROJECT_FIELDS = [
  'format',
  'id',
  'title',
  'created',
  'modified',
  'app',
  'plugins',
  'settings',
  'pluginData',
  'assets',
  'stacks',
  'blocks',
];
const BLOCK_FIELDS = ['name', 'slots', 'next', 'inside', 'collapsed', 'data'];
const PLUGIN_FIELDS = ['name', 'version'];
const ASSET_FIELDS = ['id', 'name', 'type', 'size', 'hash', 'file'];
const STACK_FIELDS = ['top', 'x', 'y'];
const JSON_INDENT = 2;

type Fields = Readonly<Record<string, unknown>>;

function sortFieldsDeep(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortFieldsDeep);
  if (typeof value !== 'object' || value === null) return value;
  const sorted: Record<string, unknown> = {};
  const entries = Object.entries(value).toSorted(([first], [second]) => compareText(first, second));
  for (const [field, fieldValue] of entries) sorted[field] = sortFieldsDeep(fieldValue);
  return sorted;
}

// Known fields first, in a fixed order; fields we don't know after them, sorted (05 §7.4, §9.2).
function orderFields(fields: Fields, knownFields: readonly string[]): Fields {
  const ordered: Record<string, unknown> = {};
  for (const field of knownFields) {
    if (fields[field] !== undefined) ordered[field] = fields[field];
  }
  const unknownFields = Object.keys(fields).filter((field) => !knownFields.includes(field));
  for (const field of unknownFields.toSorted(compareText)) {
    ordered[field] = sortFieldsDeep(fields[field]);
  }
  return ordered;
}

function orderBlock(block: ProjectBlock): Fields {
  const sortedParts = {
    slots: sortFieldsDeep(block.slots),
    inside: sortFieldsDeep(block.inside),
    data: sortFieldsDeep(block.data),
  };
  return orderFields({ ...block, ...sortedParts }, BLOCK_FIELDS);
}

function orderBlocks(project: Project): Fields {
  const ordered: Record<string, unknown> = {};
  for (const [id, block] of sortedBlocks(project)) ordered[id] = orderBlock(block);
  return ordered;
}

// The same project always makes the same text, so tests can compare files (05 §7.4).
export function writeProjectFile(project: Project, setup: ProgramSetup): string {
  const ordered = orderFields(
    {
      ...project,
      plugins: listProjectPlugins(project, setup.plugins).map((entry) =>
        orderFields(entry, PLUGIN_FIELDS),
      ),
      settings: sortFieldsDeep(project.settings),
      pluginData: sortFieldsDeep(project.pluginData),
      assets: project.assets.map((asset) => orderFields(asset, ASSET_FIELDS)),
      stacks: project.stacks.map((stack) => orderFields(stack, STACK_FIELDS)),
      blocks: orderBlocks(project),
    },
    PROJECT_FIELDS,
  );
  return `${JSON.stringify(ordered, null, JSON_INDENT)}\n`;
}
