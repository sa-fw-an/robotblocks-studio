import type { CodeShape, CodeShapes } from './code-shape';
import { LOGIC_SHAPES } from './shapes/logic-shapes';
import { MUSIC_SHAPES } from './shapes/music-shapes';
import { TURTLE_SHAPES } from './shapes/turtle-shapes';

/** Every block the code view can write, by full name. A block not here shows as a `// !` line. */
export const CODE_SHAPES: CodeShapes = { ...LOGIC_SHAPES, ...TURTLE_SHAPES, ...MUSIC_SHAPES };

/** The code shape of a block, or undefined when the code view can't write it. */
export function findCodeShape(fullName: string): CodeShape | undefined {
  return Object.hasOwn(CODE_SHAPES, fullName) ? CODE_SHAPES[fullName] : undefined;
}

/** A block found by its code shape: its full name and the shape. */
export type FoundShape = { fullName: string; shape: CodeShape };

/** The block written as `mouse.method(…)`, or undefined when no block is written that way. */
export function findMethod(method: string): FoundShape | undefined {
  for (const [fullName, shape] of Object.entries(CODE_SHAPES)) {
    if ((shape.form === 'call' || shape.form === 'value') && shape.method === method) {
      return { fullName, shape };
    }
  }
  return undefined;
}

/** The one block written as this piece of plain JavaScript, like `for` for repeat. */
export function findForm(form: 'repeat' | 'if' | 'if-else' | 'while'): FoundShape {
  for (const [fullName, shape] of Object.entries(CODE_SHAPES)) {
    if (shape.form === form) return { fullName, shape };
  }
  throw new Error(`No block is written as ${form}`);
}
