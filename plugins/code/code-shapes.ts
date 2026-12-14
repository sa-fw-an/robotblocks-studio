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
