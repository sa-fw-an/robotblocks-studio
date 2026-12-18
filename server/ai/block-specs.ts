import { readFileSync } from 'node:fs';

/** A slot or a mouth: its name in the project, and its label as the learner sees it. */
export type NamedPart = { name: string; label: string };

/** One block of the app, as `build-knowledge.ts` read it from the plugins: its full name, like
 * `music.note`, what the learner sees, and how it fits with other blocks. */
export type BlockSpec = {
  name: string;
  // The plugin's and the palette's titles, as the learner sees them, like Music and Rhythm.
  plugin: string;
  palette: string;
  label: string;
  // One of the six shapes, like holder or start; empty when it could not be read.
  shape: string;
  // What starts a start-shaped block: play, call, tool or event; empty for other blocks.
  trigger: string;
  slots: NamedPart[];
  mouths: NamedPart[];
  help: string;
};

/** Every block by its full name. */
export type BlockSpecs = ReadonlyMap<string, BlockSpec>;

/** Where the server keeps what it knows about the app's blocks and examples, written by `build-knowledge.ts`. */
export const DATA_FOLDER = new URL('./data/', import.meta.url);

/** The blocks from the list `build-knowledge.ts` wrote, by full name. */
export function blockSpecsOf(list: readonly BlockSpec[]): BlockSpecs {
  return new Map(list.map((spec) => [spec.name, spec]));
}

/** Reads `data/blocks.json`. */
export function loadBlockSpecs(): BlockSpecs {
  const list: unknown = JSON.parse(readFileSync(new URL('blocks.json', DATA_FOLDER), 'utf8'));
  if (!Array.isArray(list)) throw new Error('data/blocks.json must hold a list of blocks');
  // Our own file, written by build-knowledge.ts from the plugins: its records have this shape.
  return blockSpecsOf(list as BlockSpec[]);
}

/** The block's label, or its full name when the app has no such block. */
export function labelOf(specs: BlockSpecs, name: string): string {
  return specs.get(name)?.label ?? name;
}
