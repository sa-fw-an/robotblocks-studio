import type { BlocksApi } from '@rbs/plugin-api';
import { makeCodeShape } from './code-shape';
import type { CodeShape } from './code-shape';
import type { JavaScriptForm } from './method-names';

/** The code shape of every block the code can write, by full name. A block not here shows as a `// !` line. */
export type CodeShapes = ReadonlyMap<string, CodeShape>;

/** The code shapes of the blocks of every plugin that is on, made from their definitions. */
export function makeCodeShapes(blocks: BlocksApi): CodeShapes {
  const shapes = new Map<string, CodeShape>();
  for (const fullName of blocks.list()) {
    const definition = blocks.find(fullName);
    const shape = definition === undefined ? undefined : makeCodeShape(fullName, definition);
    if (shape !== undefined) shapes.set(fullName, shape);
  }
  return shapes;
}

/** A block found by its code shape: its full name and the shape. */
export type FoundShape = { fullName: string; shape: CodeShape };

/** The block written as `mouse.method(…)`, or undefined when no block is written that way. */
export function findMethod(shapes: CodeShapes, method: string): FoundShape | undefined {
  for (const [fullName, shape] of shapes) {
    if ((shape.form === 'call' || shape.form === 'value') && shape.method === method) {
      return { fullName, shape };
    }
  }
  return undefined;
}

/** The block written as this piece of plain JavaScript, like `for` for repeat, or undefined when its plugin is off. */
export function findForm(shapes: CodeShapes, form: JavaScriptForm): FoundShape | undefined {
  for (const [fullName, shape] of shapes) {
    if (shape.form === form) return { fullName, shape };
  }
  return undefined;
}
