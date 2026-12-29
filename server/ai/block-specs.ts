import { fieldOf } from '../json.ts';
import type { JsonValue } from '../json.ts';
import { allBlocks } from './project-reader.ts';
import type { ProjectTree } from './project-reader.ts';
import { shortName } from './prompt-text.ts';
import { labelField, lineField, listField, MOST_BLOCKS } from './sent-words.ts';

/** A slot or a mouth: its name in the project, and its label as the learner sees it. */
type NamedPart = { name: string; label: string };

/** One block of a plugin that is on, as the app sent it: what the learner sees, and how it fits with other blocks. */
export type BlockSpec = {
  // Its full name, like `music.note`.
  name: string;
  label: string;
  // The title of its palette, like Rhythm.
  palette: string;
  // One of the six shapes, like holder or start.
  shape: string;
  // What starts a start-shaped block: play, call, tool or event; empty for other blocks.
  trigger: string;
  slots: NamedPart[];
  mouths: NamedPart[];
  help: string;
  searchWords: string;
  // How the blocks it goes inside are written, like `playNote, defineMode`; empty when it goes anywhere.
  inside: string;
  // How it is written in the code language; empty for a block no program can use.
  code: string;
};

/** A plugin's name, its title, and what it is for. */
export type PluginWords = { name: string; title: string; description: string };

/** A plugin that is on, and its blocks. */
export type PluginSpec = PluginWords & { blocks: BlockSpec[] };

/** Every block by its full name. */
export type BlockSpecs = ReadonlyMap<string, BlockSpec>;

function readPart(part: unknown): NamedPart {
  return { name: labelField(part, 'name'), label: labelField(part, 'label') };
}

function readBlock(block: unknown): BlockSpec {
  return {
    name: labelField(block, 'name'),
    label: labelField(block, 'label'),
    palette: labelField(block, 'palette'),
    shape: labelField(block, 'shape'),
    trigger: labelField(block, 'trigger'),
    slots: listField(block, 'slots').map(readPart),
    mouths: listField(block, 'mouths').map(readPart),
    help: lineField(block, 'help'),
    searchWords: lineField(block, 'searchWords'),
    inside: lineField(block, 'inside'),
    code: lineField(block, 'code'),
  };
}

function readPluginWords(plugin: unknown): PluginWords {
  return {
    name: labelField(plugin, 'name'),
    title: labelField(plugin, 'title'),
    description: lineField(plugin, 'description'),
  };
}

/** The body's `plugins`: every plugin that is on, with its blocks, up to the limits of `sent-words.ts`. Empty when
 * the app sent none, as an app from before this list does. */
export function readPlugins(body: JsonValue | undefined): PluginSpec[] {
  let left = MOST_BLOCKS;
  return listField(body, 'plugins').map((plugin) => {
    const sent = fieldOf(plugin, 'blocks');
    const blocks = Array.isArray(sent) ? sent.slice(0, left).map(readBlock) : [];
    left -= blocks.length;
    return { ...readPluginWords(plugin), blocks };
  });
}

/** The body's `offPlugins`: those the learner can turn on, with what each is for. */
export function readOffPlugins(body: JsonValue | undefined): PluginWords[] {
  return listField(body, 'offPlugins').map(readPluginWords);
}

/** How the blocks that are each the only block of their own stack are written, like `start` and `whenClicked`. */
export function topMethodsOf(plugins: readonly PluginSpec[]): string[] {
  return plugins
    .flatMap(({ blocks }) => blocks)
    .filter(({ shape }) => shape === 'start')
    .map(({ code }) => code.slice(0, code.indexOf('(')));
}

/** The plugins' blocks by full name. */
export function blockSpecsOf(plugins: readonly PluginSpec[]): BlockSpecs {
  return new Map(plugins.flatMap(({ blocks }) => blocks.map((block) => [block.name, block])));
}

const NO_WORDS = {
  palette: '',
  slots: [],
  mouths: [],
  help: '',
  searchWords: '',
  inside: '',
  code: '',
};
const TRIGGERS: Readonly<Record<string, string>> = {
  'logic.start': 'play',
  'logic.action': 'call',
};

// The project's blocks as far as the project itself tells: each by its short name, and each stack's top
// block as a start block, so none is wrongly called loose.
function guessSpecs(tree: ProjectTree): BlockSpecs {
  const tops = new Set(tree.map((stack) => stack[0]?.name));
  const names = new Set(tree.flatMap((stack) => allBlocks(stack)).map(({ name }) => name));
  return new Map(
    [...names].map((name) => {
      const label = shortName(name.slice(name.indexOf('.') + 1).replaceAll('-', ' '));
      const shape = tops.has(name) ? 'start' : '';
      return [name, { ...NO_WORDS, name, label, shape, trigger: TRIGGERS[name] ?? '' }];
    }),
  );
}

/** The blocks to read a project with: the plugins' own, or a guess for an app that sent no plugins. */
export function specsFor(plugins: readonly PluginSpec[], tree: ProjectTree): BlockSpecs {
  return plugins.length === 0 ? guessSpecs(tree) : blockSpecsOf(plugins);
}

/** The block's label, or its full name when no plugin that is on has such a block. */
export function labelOf(specs: BlockSpecs, name: string): string {
  return specs.get(name)?.label ?? name;
}
