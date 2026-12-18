import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fieldOf } from '../json.ts';
import type { BlockSpec, NamedPart } from './block-specs.ts';

/** What a block's file says about how it fits: the parts `build-knowledge.ts` can read from its text. */
export type BlockShape = { shape: string; palette: string; trigger: string; mouths: string[] };

// A start block always has one mouth, named do.
const START_MOUTH = 'do';

function firstMatch(source: string, pattern: RegExp): string {
  return pattern.exec(source)?.[1] ?? '';
}

function readTrigger(source: string): string {
  const named = firstMatch(source, /trigger: '([a-z]+)'/);
  if (named !== '') return named;
  // A trigger written as an object, like { on: 'sensors.keyPressed' }, waits for a plugin's event.
  return /trigger: [{\w]/.test(source) ? 'event' : '';
}

/** The shape, palette, trigger and mouths written in a block's file, as `defineBlock` takes them. */
export function readBlockShape(source: string): BlockShape {
  const shape = firstMatch(source, /shape: '([a-z-]+)'/);
  const mouthList = firstMatch(source, /mouths: \[([^\]]*)\]/);
  const mouths = [...mouthList.matchAll(/'([^']+)'/g)].map((found) => found[1] ?? '');
  return {
    shape,
    palette: firstMatch(source, /palette: '([a-z-]+)'/),
    trigger: shape === 'start' ? readTrigger(source) : '',
    mouths: shape === 'start' ? [START_MOUTH] : mouths,
  };
}

// A block made by a shared function, like neighbourBlock('neighbour', …), is defined in that function's file.
function shapeSource(blocksFolder: string, file: string): string {
  const source = readFileSync(join(blocksFolder, file), 'utf8');
  if (source.includes('shape:')) return source;
  const imported = /from '(\.\.?\/[^']+)'/.exec(source)?.[1];
  const path = imported === undefined ? '' : join(blocksFolder, `${imported}.ts`);
  return existsSync(path) ? readFileSync(path, 'utf8') : source;
}

function textOf(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

// Each part by its name, labelled with the words in the text file, or its name when it has none.
function namedParts(names: readonly string[], labels: unknown): NamedPart[] {
  return names.map((name) => ({ name, label: textOf(fieldOf(labels, name)) || name }));
}

function slotNames(blockText: unknown): string[] {
  const slots = fieldOf(blockText, 'slots');
  return typeof slots === 'object' && slots !== null ? Object.keys(slots) : [];
}

/** One block's spec, from its file's shape and its plugin's English words (its `text/en.json`). */
export function blockSpecOf(
  plugin: string,
  name: string,
  shape: BlockShape,
  text: unknown,
): BlockSpec {
  const blockText = fieldOf(text, name);
  return {
    name: `${plugin}.${name}`,
    plugin: textOf(fieldOf(text, 'title')) || plugin,
    palette: textOf(fieldOf(fieldOf(text, 'palettes'), shape.palette)) || shape.palette,
    label: textOf(fieldOf(blockText, 'label')) || name,
    shape: shape.shape,
    trigger: shape.trigger,
    slots: namedParts(slotNames(blockText), fieldOf(blockText, 'slots')),
    mouths: namedParts(shape.mouths, fieldOf(blockText, 'mouths')),
    help: textOf(fieldOf(blockText, 'help')),
  };
}

/** Every block of one plugin folder, like `plugins/music`, read from its `blocks/` files and `text/en.json`. */
export function readPluginBlocks(pluginFolder: string, plugin: string): BlockSpec[] {
  const blocksFolder = join(pluginFolder, 'blocks');
  if (!existsSync(blocksFolder)) return [];
  const text: unknown = JSON.parse(readFileSync(join(pluginFolder, 'text', 'en.json'), 'utf8'));
  return readdirSync(blocksFolder)
    .filter((file) => file.endsWith('.ts'))
    .sort()
    .map((file) =>
      blockSpecOf(
        plugin,
        file.slice(0, -'.ts'.length),
        readBlockShape(shapeSource(blocksFolder, file)),
        text,
      ),
    );
}
