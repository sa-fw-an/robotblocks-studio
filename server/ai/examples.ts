import { readFileSync } from 'node:fs';
import { fieldOf } from '../json.ts';
import type { BlockSpecs } from './block-specs.ts';
import { allBlocks, readProject } from './project-reader.ts';
import type { ProjectTree } from './project-reader.ts';
import { renderProject } from './render-project.ts';
import { findBest } from './search.ts';

/** One of the app's example projects, and the full names of the blocks it uses. */
export type Example = { title: string; tree: ProjectTree; blocks: ReadonlySet<string> };

// The app's own files, so there is no copy to forget. The container's Dockerfile brings them along.
const EXAMPLES_FOLDER = new URL('../../apps/studio/examples/', import.meta.url);
// An example is quoted to show how blocks fit together; its start is enough for that.
const MOST_EXAMPLE_CHARACTERS = 1_500;
const MOST_EXAMPLES = 2;

function readJson(file: string): unknown {
  return JSON.parse(readFileSync(new URL(file, EXAMPLES_FOLDER), 'utf8'));
}

/** Reads the app's example projects, those `examples.json` lists. */
export function loadExamples(): Example[] {
  const list = readJson('examples.json');
  if (!Array.isArray(list)) throw new Error('examples.json must hold a list of examples');
  return list.map((entry) => {
    const file = String(fieldOf(entry, 'file'));
    const tree = readProject(readJson(file));
    if (tree === undefined) throw new Error(`The example ${file} is not a project`);
    const blocks = new Set(tree.flatMap((stack) => allBlocks(stack)).map(({ name }) => name));
    return { title: String(fieldOf(entry, 'title')), tree, blocks };
  });
}

function writeExample(specs: BlockSpecs, { title, tree }: Example) {
  const outline = renderProject(specs, tree, MOST_EXAMPLE_CHARACTERS);
  const text =
    outline.length > MOST_EXAMPLE_CHARACTERS
      ? `${outline.slice(0, MOST_EXAMPLE_CHARACTERS)}\n...`
      : outline;
  return { title, text };
}

/** The examples that best match a question, as outlines. One with a block that is not on is left out. */
export function quoteExamples(
  examples: readonly Example[],
  specs: BlockSpecs,
  question: string,
): string {
  const usable = examples.filter(({ blocks }) => [...blocks].every((name) => specs.has(name)));
  const written = usable.map((example) => writeExample(specs, example));
  return findBest(written, question, MOST_EXAMPLES)
    .map(({ title, text }) => `Example project: ${title}\n${text}`)
    .join('\n\n');
}
