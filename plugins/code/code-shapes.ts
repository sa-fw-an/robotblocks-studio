import type { BlocksApi } from '@rbs/plugin-api';
import { makeCodeShape } from './code-shape';
import type { CodeShape } from './code-shape';
import type { JavaScriptForm } from './method-names';

/** A block found by its code shape: its full name and the shape. */
export type FoundShape = { fullName: string; shape: CodeShape };

/** The code shape of every block the code can write, by full name, and the block each `mouse.method(…)` call stands for. A block not here shows as a `// !` line. */
export type CodeShapes = {
  byName: ReadonlyMap<string, CodeShape>;
  byMethod: ReadonlyMap<string, FoundShape>;
};

// Two blocks with one method would read back as the wrong block, so this stops it at once.
function addMethod(byMethod: Map<string, FoundShape>, found: FoundShape): void {
  if (found.shape.form !== 'call' && found.shape.form !== 'value') return;
  const taken = byMethod.get(found.shape.method);
  if (taken !== undefined) {
    throw new Error(
      `${taken.fullName} and ${found.fullName} are both written as mouse.${found.shape.method}(…). Name one in method-names.ts.`,
    );
  }
  byMethod.set(found.shape.method, found);
}

function makeCodeShapes(blocks: BlocksApi): CodeShapes {
  const byName = new Map<string, CodeShape>();
  const byMethod = new Map<string, FoundShape>();
  for (const fullName of blocks.list()) {
    const definition = blocks.find(fullName);
    const shape = definition === undefined ? undefined : makeCodeShape(fullName, definition);
    if (shape === undefined) continue;
    byName.set(fullName, shape);
    addMethod(byMethod, { fullName, shape });
  }
  return { byName, byMethod };
}

// The blocks change only when plugins are switched, and then each plugin gets a new `api.blocks`.
const madeShapes = new WeakMap<BlocksApi, CodeShapes>();

/** The code shapes of the blocks of every plugin that is on, made from their definitions once for each `api.blocks`. */
export function codeShapesOf(blocks: BlocksApi): CodeShapes {
  const made = madeShapes.get(blocks);
  if (made !== undefined) return made;
  const shapes = makeCodeShapes(blocks);
  madeShapes.set(blocks, shapes);
  return shapes;
}

/** The block written as this piece of plain JavaScript, like `for` for repeat, or undefined when its plugin is off. */
export function findForm(shapes: CodeShapes, form: JavaScriptForm): FoundShape | undefined {
  for (const [fullName, shape] of shapes.byName) {
    if (shape.form === form) return { fullName, shape };
  }
  return undefined;
}
