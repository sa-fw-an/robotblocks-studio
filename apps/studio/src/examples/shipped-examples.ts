import type { ExampleProject } from '@rbs/app';
import exampleList from '../../examples/examples.json' with { type: 'json' };

// Each example file loads only when it is picked, so the examples add nothing to the app's start (10 §3.2).
const exampleFiles = import.meta.glob<string>(
  ['../../examples/*.json', '!../../examples/examples.json'],
  { query: '?raw', import: 'default' },
);
// The pictures v3's examples hold are files the build puts in its media folder, fetched only when their example opens.
const exampleAssetFiles = import.meta.glob<string>('../../examples/assets/*', {
  query: '?url',
  import: 'default',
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

/** The example projects that ship with the app: v3's examples, converted (see examples/CREDITS.md). */
export const SHIPPED_EXAMPLES: readonly ExampleProject[] = exampleList.map((example) => ({
  title: example.title,
  hasMissingBlocks: example.unsupported.length > 0,
  read: loaderFor(example.file),
  readAssetFile,
}));
