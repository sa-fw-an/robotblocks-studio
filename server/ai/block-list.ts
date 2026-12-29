import type { AppAction } from './app-actions.ts';
import type { BlockSpec, PluginSpec, PluginWords } from './block-specs.ts';
import { asData } from './prompt-text.ts';
import { findBest } from './search.ts';

// Enough for what a question is about, and short enough for the smallest request.
const MOST_MATCHES = 6;

// How a block is used in a program, as the heading over its lines says it.
function useOf({ code, shape }: BlockSpec): string {
  if (code === '') return 'opened with a click, never in a program';
  if (shape === 'start') return 'each the only block of its own stack';
  return shape === 'value' || shape === 'yes-no' ? 'values' : 'calls';
}

// Like `playPitch(pitch) // pitch: Plays this note. Goes inside: playNote(…), defineMode(…).` Without the brackets
// a model takes a name for the name of an action.
function blockLine({ code, label, help, inside }: BlockSpec): string {
  const place = inside === '' ? '' : ` Goes inside: ${inside.replaceAll(', ', '(…), ')}(…).`;
  return `${code} // ${label}: ${help}${place}`.trim();
}

// The blocks under a heading for each palette and use, like `Rhythm palette, calls:`.
function pluginLines({ name, title, description, blocks }: PluginSpec): string[] {
  const groups = new Map<string, string[]>();
  for (const block of blocks) {
    const heading = `${block.palette} palette, ${useOf(block)}:`;
    const lines = groups.get(heading) ?? [];
    lines.push(blockLine(block));
    groups.set(heading, lines);
  }
  return [`## ${name} (${title}: ${description})`, ...[...groups].flat(2)];
}

/** Every block of the plugins that are on, one a line: how it is written, its label, and what it does. */
export function writeBlockList(plugins: readonly PluginSpec[]): string {
  return asData(plugins.flatMap(pluginLines).join('\n'));
}

/** The plugins that are off, one a line with what each is for, or only their titles for a request with little room. */
export function writeOffPlugins(plugins: readonly PluginWords[], hasAbout: boolean): string {
  if (!hasAbout) return asData(plugins.map(({ title }) => title).join(', '));
  return asData(plugins.map(({ title, description }) => `${title}: ${description}`).join('\n'));
}

/** The blocks and tools that best match a question, one a line as in the whole list, for a request with no room for it.
 * With `canOpen`, a tool has the name that opens it: without it the model takes the tool for one it can't use. */
export function writeMatches(
  plugins: readonly PluginSpec[],
  actions: readonly AppAction[],
  { question, canOpen }: { question: string; canOpen: boolean },
): string {
  const blocks = plugins.flatMap(({ title: plugin, blocks: owned }) =>
    // A block that only opens a tool says nothing that the tool's own line doesn't.
    owned
      .filter(({ code }) => !canOpen || code !== '')
      .map((block) => ({
        title: block.label,
        text: [
          block.name,
          plugin,
          block.palette,
          ...block.slots.map(({ label }) => label),
          block.help,
          block.searchWords,
        ].join(' '),
        line: `${blockLine(block)} (${block.palette} palette, ${useOf(block)})`,
      })),
  );
  const tools = actions
    .filter(({ about }) => about !== '')
    .map(({ name, words, about }) => ({
      title: words,
      text: about,
      line: `${canOpen ? `[[do: ${name}]]` : '//'} ${words}: ${about}`,
    }));
  const found = findBest([...blocks, ...tools], question, MOST_MATCHES);
  return asData(found.map(({ line }) => line).join('\n'));
}
