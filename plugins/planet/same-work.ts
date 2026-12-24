import type { Project } from '@rbs/plugin-api';

// The same fields in the same order, so only what they hold can differ.
function sortFields(_name: string, value: unknown): unknown {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return value;
  const fields = Object.entries(value);
  return Object.fromEntries(fields.toSorted(([first], [second]) => (first < second ? -1 : 1)));
}

function workOf({ stacks, blocks, assets, settings, pluginData }: Project): string {
  // Going back can list the same files in another order.
  const files = assets.toSorted((first, second) => (first.id < second.id ? -1 : 1));
  return JSON.stringify({ stacks, blocks, files, settings, pluginData }, sortFields);
}

/** True when two projects hold the same work, whatever their titles and dates. */
export function isSameWork(first: Project, second: Project): boolean {
  return workOf(first) === workOf(second);
}
