import { pluginOfName } from '@rbs/plugin-api';
import type { CodeShape } from './code-shape';
import type { CodeShapes } from './code-shapes';
import { writeExample } from './write-example';

/** One plugin's blocks written as code, for the How to write it list. */
export type ExampleGroup = { plugin: string; examples: string[] };

// A call is a line of its own, so it is shown as one; a value goes inside another block's ( ).
function writeLine(shape: CodeShape): string {
  const example = writeExample(shape);
  return shape.form === 'call' ? `await ${example};` : example;
}

/** One example per code shape, grouped by the plugin that owns the block, keeping those that hold `search`. */
export function listExamples(shapes: CodeShapes, search: string): ExampleGroup[] {
  const wanted = search.trim().toLowerCase();
  const groups: ExampleGroup[] = [];
  for (const [fullName, shape] of shapes.byName) {
    const line = writeLine(shape);
    if (!line.toLowerCase().includes(wanted)) continue;
    const plugin = pluginOfName(fullName);
    const group = groups.find((found) => found.plugin === plugin);
    if (group === undefined) groups.push({ plugin, examples: [line] });
    else group.examples.push(line);
  }
  return groups;
}
