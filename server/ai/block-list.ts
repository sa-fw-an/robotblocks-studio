import type { AppAction } from './app-actions.ts';
import type { BlockSpec, PluginSpec } from './block-specs.ts';
import { asData } from './prompt-text.ts';
import { findBest } from './search.ts';

// Enough for what a question is about, and short enough for the smallest request.
const MOST_MATCHES = 6;

// How a block is used in a program, as the heading over its lines says it.
function useOf({ code, shape }: BlockSpec): string {
  if (code === '') return 'opened with a click, never in a program';
  return shape === 'value' || shape === 'yes-no' ? 'values' : 'calls';
}

// Like `playNote(value='1/4', {do}) // note: Plays the blocks inside for this long.`
function blockLine({ code, label, help }: BlockSpec): string {
  return `${code} // ${label}: ${help}`.trim();
}

// The blocks under a heading for each palette and use, like `Rhythm palette, calls:`.
function pluginLines({ name, title, description, blocks }: PluginSpec): string[] {
  const groups = new Map<string, string[]>();
  for (const block of blocks) {
    const heading = `${block.palette} palette, ${useOf(block)}:`;
    groups.set(heading, [...(groups.get(heading) ?? []), blockLine(block)]);
  }
  return [`## ${name} (${title}: ${description})`, ...[...groups].flat(2)];
}

/** Every block of the plugins that are on, one a line: how it is written, its label, and what it does. */
export function writeBlockList(plugins: readonly PluginSpec[]): string {
  return asData(plugins.flatMap(pluginLines).join('\n'));
}

/** The blocks and tools that best match a question, one a line as in the whole list, for a request with no room for it. */
export function writeMatches(
  plugins: readonly PluginSpec[],
  actions: readonly AppAction[],
  question: string,
): string {
  const blocks = plugins.flatMap(({ title: plugin, blocks: owned }) =>
    owned.map((block) => ({
      title: block.label,
      text: [
        block.name,
        plugin,
        block.palette,
        ...block.slots.map(({ label }) => label),
        block.help,
        block.searchWords,
      ].join(' '),
      line: `${blockLine(block)} (${block.palette} palette)`,
    })),
  );
  const tools = actions
    .filter(({ about }) => about !== '')
    .map(({ words, about }) => ({ title: words, text: about, line: `// ${words}: ${about}` }));
  const found = findBest([...blocks, ...tools], question, MOST_MATCHES);
  return asData(found.map(({ line }) => line).join('\n'));
}
