import { fieldOf } from '../json.ts';
import type { JsonValue } from '../json.ts';
import { allBlocks } from './project-reader.ts';
import type { ProjectTree } from './project-reader.ts';
import { oneLine, shortName } from './prompt-text.ts';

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
  // How it is written in the code language; empty for a block no program can use.
  code: string;
};

/** A plugin that is on, what it is for, and its blocks. */
export type PluginSpec = { name: string; title: string; description: string; blocks: BlockSpec[] };

/** Every block by its full name. */
export type BlockSpecs = ReadonlyMap<string, BlockSpec>;

// About twice what the app has today: 371 blocks, a help line of up to 250 characters.
const MOST_PLUGINS = 100;
const MOST_BLOCKS_IN_PLUGIN = 200;
const MOST_PARTS = 20;
const MOST_LABEL_CHARS = 60;
const MOST_HELP_CHARS = 400;
const MOST_CODE_CHARS = 500;

function textField(value: unknown, name: string, mostChars: number): string {
  const text = fieldOf(value, name);
  return typeof text === 'string' ? oneLine(text, mostChars) : '';
}

function listField(value: unknown, name: string, mostItems: number): unknown[] {
  const list = fieldOf(value, name);
  return Array.isArray(list) ? list.slice(0, mostItems) : [];
}

function readPart(part: unknown): NamedPart {
  return {
    name: textField(part, 'name', MOST_LABEL_CHARS),
    label: textField(part, 'label', MOST_LABEL_CHARS),
  };
}

function readBlock(block: unknown): BlockSpec {
  return {
    name: textField(block, 'name', MOST_LABEL_CHARS),
    label: textField(block, 'label', MOST_LABEL_CHARS),
    palette: textField(block, 'palette', MOST_LABEL_CHARS),
    shape: textField(block, 'shape', MOST_LABEL_CHARS),
    trigger: textField(block, 'trigger', MOST_LABEL_CHARS),
    slots: listField(block, 'slots', MOST_PARTS).map(readPart),
    mouths: listField(block, 'mouths', MOST_PARTS).map(readPart),
    help: textField(block, 'help', MOST_HELP_CHARS),
    searchWords: textField(block, 'searchWords', MOST_HELP_CHARS),
    code: textField(block, 'code', MOST_CODE_CHARS),
  };
}

/** The body's `plugins`: every plugin that is on, with its blocks. Too long is cut, not refused. Empty when
 * the app sent none, as an app from before this list does. */
export function readPlugins(body: JsonValue | undefined): PluginSpec[] {
  return listField(body, 'plugins', MOST_PLUGINS).map((plugin) => ({
    name: textField(plugin, 'name', MOST_LABEL_CHARS),
    title: textField(plugin, 'title', MOST_LABEL_CHARS),
    description: textField(plugin, 'description', MOST_HELP_CHARS),
    blocks: listField(plugin, 'blocks', MOST_BLOCKS_IN_PLUGIN).map(readBlock),
  }));
}

/** The plugins' blocks by full name. */
export function blockSpecsOf(plugins: readonly PluginSpec[]): BlockSpecs {
  return new Map(plugins.flatMap(({ blocks }) => blocks.map((block) => [block.name, block])));
}

const NO_WORDS = { palette: '', slots: [], mouths: [], help: '', searchWords: '', code: '' };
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
