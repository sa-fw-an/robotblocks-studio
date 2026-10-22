import type { ExampleProject } from '@rbs/app';
import exampleList from '../../examples/examples.json' with { type: 'json' };

// Each example file loads only when it is picked, so the examples add nothing to the app's start (10 §3.2).
const exampleFiles = import.meta.glob<string>(
  ['../../examples/*.json', '!../../examples/examples.json'],
  { query: '?raw', import: 'default' },
);

function loaderFor(file: string): () => Promise<string> {
  const load = exampleFiles[`../../examples/${file}`];
  if (load === undefined) throw new Error(`The example ${file} is listed but has no file`);
  return load;
}

/** The example projects that ship with the app: v3's examples, converted (see examples/CREDITS.md). */
export const SHIPPED_EXAMPLES: readonly ExampleProject[] = exampleList.map((example) => ({
  title: example.title,
  hasMissingBlocks: example.unsupported.length > 0,
  read: loaderFor(example.file),
}));
