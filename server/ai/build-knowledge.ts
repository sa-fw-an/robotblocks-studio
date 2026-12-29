import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fieldOf } from '../json.ts';
import type { BlockSpec, BlockSpecs } from './block-specs.ts';
import { blockSpecsOf, DATA_FOLDER } from './block-specs.ts';
import type { KnowledgeDocument } from './knowledge.ts';
import { readProject } from './project-reader.ts';
import { readPluginBlocks } from './read-block-files.ts';
import { renderProject } from './render-project.ts';

// An example is quoted to show how blocks fit together; its start is enough for that.
const MOST_EXAMPLE_CHARACTERS = 1_500;

/** One block as a document: its label, palette, slots and help, like a card about it. */
export function blockDocument(spec: BlockSpec): KnowledgeDocument {
  const parts = [
    `Block: ${spec.label} (full name ${spec.name}).`,
    `Palette: ${spec.palette}, in the ${spec.plugin} plugin.`,
  ];
  if (spec.slots.length > 0)
    parts.push(`Slots: ${spec.slots.map((slot) => slot.label).join(', ')}.`);
  if (spec.mouths.length > 0) parts.push('It holds other blocks inside it.');
  if (spec.help !== '') parts.push(spec.help);
  return { id: `block:${spec.name}`, kind: 'block', title: spec.label, text: parts.join(' ') };
}

/** One plugin as a document: what it is for, from its text file, and the labels of its blocks, if it has any. */
export function pluginDocument(
  name: string,
  text: unknown,
  specs: readonly BlockSpec[],
): KnowledgeDocument {
  const title = fieldOf(text, 'title');
  const description = fieldOf(text, 'description');
  const toolLine = fieldOf(text, 'toolLine');
  const labels = specs.map((spec) => spec.label).join(', ');
  return {
    id: `plugin:${name}`,
    kind: 'plugin',
    title: typeof title === 'string' ? title : name,
    text: [
      typeof description === 'string' ? description : '',
      typeof toolLine === 'string' ? `${toolLine}.` : '',
      specs.length === 0
        ? 'This is a tool, not a block: open it from the Tools tab beside Blocks.'
        : `Its blocks: ${labels}.`,
    ]
      .filter((part) => part !== '')
      .join(' '),
  };
}

/** One example project as a document: its title and its blocks as the model reads a project. */
export function exampleDocument(
  specs: BlockSpecs,
  file: string,
  title: string,
  project: unknown,
): KnowledgeDocument | undefined {
  const tree = readProject(project);
  if (tree === undefined) return undefined;
  const rendered = renderProject(specs, tree);
  const cut =
    rendered.length > MOST_EXAMPLE_CHARACTERS
      ? `${rendered.slice(0, MOST_EXAMPLE_CHARACTERS)}\n...`
      : rendered;
  return {
    id: `example:${file}`,
    kind: 'example',
    title,
    text: `Example project: ${title}\n${cut}`,
  };
}

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function pluginNames(pluginsFolder: string): string[] {
  return readdirSync(pluginsFolder, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

// A tool that needs a server feature may be off, and then nothing in the app names it.
function isTool(pluginFolder: string): boolean {
  const info = readFileSync(join(pluginFolder, 'plugin.ts'), 'utf8');
  return info.includes("group: 'tools'") && !info.includes('serverFeature:');
}

function exampleDocuments(specs: BlockSpecs, examplesFolder: string): KnowledgeDocument[] {
  const list = readJson(join(examplesFolder, 'examples.json'));
  if (!Array.isArray(list)) return [];
  return list.flatMap((entry) => {
    const file = fieldOf(entry, 'file');
    const title = fieldOf(entry, 'title');
    if (typeof file !== 'string' || typeof title !== 'string') return [];
    return exampleDocument(specs, file, title, readJson(join(examplesFolder, file))) ?? [];
  });
}

/** Reads every plugin's blocks and words, and the example projects, from the repo at `root`: the
 * blocks, and the documents the prompts quote. */
export function readKnowledge(root: string): {
  blocks: BlockSpec[];
  documents: KnowledgeDocument[];
} {
  const pluginsFolder = join(root, 'plugins');
  const blocks: BlockSpec[] = [];
  const documents: KnowledgeDocument[] = [];
  for (const name of pluginNames(pluginsFolder)) {
    const pluginBlocks = readPluginBlocks(join(pluginsFolder, name), name);
    if (pluginBlocks.length === 0 && !isTool(join(pluginsFolder, name))) continue;
    blocks.push(...pluginBlocks);
    documents.push(
      pluginDocument(name, readJson(join(pluginsFolder, name, 'text', 'en.json')), pluginBlocks),
    );
  }
  documents.push(...blocks.map(blockDocument));
  documents.push(
    ...exampleDocuments(blockSpecsOf(blocks), join(root, 'apps', 'studio', 'examples')),
  );
  return { blocks, documents };
}

/** Writes what the AI tools know, as `readKnowledge` reads it: `data/blocks.json` and `data/knowledge.json`. */
function buildKnowledge(root: string): void {
  const { blocks, documents } = readKnowledge(root);
  writeFileSync(new URL('blocks.json', DATA_FOLDER), `${JSON.stringify(blocks, null, 1)}\n`);
  writeFileSync(new URL('knowledge.json', DATA_FOLDER), `${JSON.stringify(documents, null, 1)}\n`);
  process.stdout.write(
    `${String(blocks.length)} blocks and ${String(documents.length)} documents written\n`,
  );
}

// Run after blocks, their English words or the examples change: `pnpm --filter @rbs/server knowledge`.
// A test checks the files are up to date.
if (import.meta.main) buildKnowledge(fileURLToPath(new URL('../../', import.meta.url)));
