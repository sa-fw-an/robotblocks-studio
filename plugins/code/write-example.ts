import type { CodeShape } from './code-shape';
import { writeLiteral } from './write-value';

/** How a block is written with its default values, like `mouse.arc(90, 100)`, to show in a problem. */
export function writeExample(shape: CodeShape): string {
  if (shape.form !== 'call' && shape.form !== 'value') return '';
  const slots = shape.slots.map((slot) => writeLiteral(slot.default));
  const mouths = shape.mouths.map(() => 'async () => { … }');
  return `mouse.${shape.method}(${[...slots, ...mouths].join(', ')})`;
}
