import { defineBlock } from '@rbs/plugin-api';
import { addNumbers } from '../number-maths';
import { readNumberValue, valueToPrintedText } from '../values';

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
    const leftNumber = readNumberValue(left);
    const rightNumber = readNumberValue(right);
    if (leftNumber === undefined || rightNumber === undefined) {
      return valueToPrintedText(ctx, left) + valueToPrintedText(ctx, right);
    }
    return addNumbers(leftNumber, rightNumber);
  },
});
