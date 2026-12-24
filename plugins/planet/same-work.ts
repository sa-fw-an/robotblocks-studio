import type { Project } from '@rbs/plugin-api';

// The same fields in the same order, so only what they hold can differ.
function sortFields(_name: string, value: unknown): unknown {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return value;
  const fields = Object.entries(value);
  return Object.fromEntries(fields.toSorted(([first], [second]) => (first < second ? -1 : 1)));
}

// Edits keep what they don't touch as the same object, so most of a big project is quick to compare.
function isSame(first: unknown, second: unknown): boolean {
  return (
    first === second || JSON.stringify(first, sortFields) === JSON.stringify(second, sortFields)
  );
}

function hasSameBlocks({ blocks }: Project, { blocks: others }: Project): boolean {
  const ids = Object.keys(blocks);
  if (ids.length !== Object.keys(others).length) return false;
  return ids.every((id) => isSame(blocks[id], others[id]));
}

// Going back can list the same files in another order.
function sortedFiles({ assets }: Project) {
  return assets.toSorted((first, second) => (first.id < second.id ? -1 : 1));
}

/** True when two projects hold the same work, whatever their titles and dates. */
export function isSameWork(first: Project, second: Project): boolean {
  return (
    isSame(first.stacks, second.stacks) &&
    hasSameBlocks(first, second) &&
    isSame(sortedFiles(first), sortedFiles(second)) &&
    isSame(first.settings, second.settings) &&
    isSame(first.pluginData, second.pluginData)
  );
}
