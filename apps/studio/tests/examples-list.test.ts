import { existsSync, readdirSync, statSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readExampleFile, readExampleList } from './example-base';

type ProjectBlock = {
  name: string;
  slots?: Record<string, unknown>;
  next?: string;
  inside?: Record<string, string>;
};
type ExampleFile = { stacks: { top: string }[]; blocks: Record<string, ProjectBlock> };

function writeValue(blocks: Record<string, ProjectBlock>, value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => writeValue(blocks, item));
  const isPlugged = typeof value === 'object' && value !== null && 'block' in value;
  return isPlugged && typeof value.block === 'string' ? writeStack(blocks, value.block) : value;
}

// A stack written out with each block in place of its id, so two copies read the same whatever their ids.
function writeStack(blocks: Record<string, ProjectBlock>, top: string): unknown[] {
  const written: unknown[] = [];
  for (let id: string | undefined = top; id !== undefined; id = blocks[id]?.next) {
    const block = blocks[id];
    if (block === undefined) throw new Error(`The block ${id} is missing`);
    const slots = Object.entries(block.slots ?? {}).map(([slot, value]) => [
      slot,
      writeValue(blocks, value),
    ]);
    const mouths = Object.entries(block.inside ?? {}).map(([mouth, inner]) => [
      mouth,
      writeStack(blocks, inner),
    ]);
    written.push([block.name, slots, mouths]);
  }
  return written;
}

// Where the stacks sit is left out: a copy moved somewhere else is still a copy.
function writeExample(file: string): string {
  // A checked boundary: example files are files we write in this shape.
  const project = JSON.parse(readExampleFile(file)) as ExampleFile;
  const stacks = project.stacks.map((stack) =>
    JSON.stringify(writeStack(project.blocks, stack.top)),
  );
  return JSON.stringify(stacks.toSorted());
}

test('every example file is in the list, once', () => {
  const files = readdirSync(new URL('../examples', import.meta.url)).filter(
    (file) => file.endsWith('.json') && file !== 'examples.json',
  );

  expect(
    readExampleList()
      .map(({ file }) => file)
      .toSorted(),
  ).toEqual(files.toSorted());
});

test('no two examples hold the same blocks', () => {
  const firstFileOf = new Map<string, string>();
  const copies: string[] = [];
  for (const { file } of readExampleList()) {
    const written = writeExample(file);
    const first = firstFileOf.get(written);
    if (first !== undefined) copies.push(`${file} copies ${first}`);
    firstFileOf.set(written, file);
  }

  expect(copies).toEqual([]);
});

// These wait for a click or a typed answer, so by themselves they show and play nothing.
const NO_PICTURE = [
  '5-limit-lattice.json',
  'harmonics-single-string.json',
  'tonality-square.json',
  'virtual-whiteboard.json',
];
const MOST_PICTURE_BYTES = 40_000;

test('every example that shows or plays something has a small picture for its card', () => {
  const pictures = readExampleList().map(({ file }) => ({
    file,
    url: new URL(`../examples/pictures/${file.replace('.json', '.webp')}`, import.meta.url),
  }));

  const missing = pictures.filter(({ url }) => !existsSync(url)).map(({ file }) => file);
  const heavy = pictures.filter(
    ({ url }) => existsSync(url) && statSync(url).size > MOST_PICTURE_BYTES,
  );

  expect(missing).toEqual(NO_PICTURE);
  expect(heavy).toEqual([]);
});
