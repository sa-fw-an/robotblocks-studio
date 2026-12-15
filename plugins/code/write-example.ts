import type { CodeShape } from './code-shape';
import { writeLiteral } from './write-value';

/** How a block is written with its default values, like `mouse.arc(90, 100)`, `1 + 1` or `while (true) { … }`. */
export function writeExample(shape: CodeShape): string {
  const slots = shape.slots.map((slot) => writeLiteral(slot.default));
  const [firstSlot = ''] = slots;
  switch (shape.form) {
    case 'repeat':
      return `for (let i = 0; i < ${firstSlot}; i++) { … }`;
    case 'if':
      return `if (${firstSlot}) { … }`;
    case 'if-else':
      return `if (${firstSlot}) { … } else { … }`;
    case 'while':
      return `while (${firstSlot}) { … }`;
    case 'call':
    case 'value': {
      if (shape.operator !== undefined) {
        const { sign } = shape.operator;
        return slots.length === 1 ? `${sign}${firstSlot}` : slots.join(` ${sign} `);
      }
      const mouths = shape.mouths.map(() => 'async () => { … }');
      return `mouse.${shape.method}(${[...slots, ...mouths].join(', ')})`;
    }
  }
}
