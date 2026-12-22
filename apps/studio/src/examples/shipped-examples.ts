import type { ExampleGroup, ExampleProject } from '@rbs/app';
import exampleList from '../../examples/examples.json' with { type: 'json' };

// Each example file loads only when it is picked, so the examples add nothing to the app's start.
const exampleFiles = import.meta.glob<string>(
  ['../../examples/*.json', '!../../examples/examples.json'],
  { query: '?raw', import: 'default' },
);
// The pictures some examples hold are files the build puts in its media folder, fetched only when their example opens.
const exampleAssetFiles = import.meta.glob<string>('../../examples/assets/*', {
  query: '?url',
  import: 'default',
});

// The card pictures `pnpm example-pictures` draws. Each is fetched only when its card scrolls into view.
const examplePictures = import.meta.glob<string>('../../examples/pictures/*.webp', {
  query: '?url',
  import: 'default',
  eager: true,
});

function loaderFor(file: string): () => Promise<string> {
  const load = exampleFiles[`../../examples/${file}`];
  if (load === undefined) throw new Error(`The example ${file} is listed but has no file`);
  return load;
}

async function readAssetFile(path: string): Promise<Uint8Array | undefined> {
  const load = exampleAssetFiles[`../../examples/${path}`];
  if (load === undefined) return undefined;
  const response = await fetch(await load());
  if (!response.ok) throw new Error(`The example file ${path} couldn't be fetched`);
  return new Uint8Array(await response.arrayBuffer());
}

function readGroup(name: string): ExampleGroup {
  if (name === 'songs' || name === 'sounds' || name === 'drawing' || name === 'games') return name;
  throw new Error(`There is no example group called ${name}`);
}

/** The example projects that ship with the app (where they come from: NOTICE.md). */
export const SHIPPED_EXAMPLES: readonly ExampleProject[] = exampleList.map((example) => ({
  title: example.title,
  group: readGroup(example.group),
  isStarter: 'isStarter' in example,
  picture: examplePictures[`../../examples/pictures/${example.file.replace('.json', '.webp')}`],
  hasMissingBlocks: example.unsupported.length > 0,
  read: loaderFor(example.file),
  readAssetFile,
}));
