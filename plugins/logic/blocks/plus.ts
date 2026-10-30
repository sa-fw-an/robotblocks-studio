import { defineBlock } from '@rbs/plugin-api';
import type { Fraction, Value } from '@rbs/plugin-api';
import { addNumbers } from '../number-maths';
import { readNumberValue, valueToPrintedText } from '../values';

// Text is words, as in v3, so "3.1" + 4 is "3.14". Only fraction text like "1/3" adds: that is how a
// project saves a fraction, while a typed "3" or "3.1" is saved as a number (05 §3.1).
function readSide(value: Value): Fraction | number | undefined {
  if (typeof value === 'string' && !value.includes('/')) return undefined;
  return readNumberValue(value);
}

export default defineBlock({
  name: 'plus',
  palette: 'number',
  shape: 'value',
  gives: 'anything',
  slots: {
    left: { type: 'anything', default: 1 },
    right: { type: 'anything', default: 1 },
  },
  // Like v3, words join when either side isn't a number; numbers and fractions add exactly (11 §5.1).
  run(ctx, { left, right }) {
    const leftNumber = readSide(left);
    const rightNumber = readSide(right);
    if (leftNumber === undefined || rightNumber === undefined) {
      return valueToPrintedText(ctx, left) + valueToPrintedText(ctx, right);
    }
    return addNumbers(leftNumber, rightNumber);
  },
});
