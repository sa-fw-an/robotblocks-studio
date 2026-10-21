import { defineBlock } from '@rbs/plugin-api';

const LARGEST_LETTER_NUMBER = 0x10ffff; // The last Unicode code point.

export default defineBlock({
  name: 'to-letter',
  palette: 'extras',
  shape: 'value',
  gives: 'text',
  slots: {
    value: {
      type: 'number',
      default: 65,
      rules: { min: 1, max: LARGEST_LETTER_NUMBER, whole: true },
    },
  },
  run: (_ctx, { value }) => String.fromCodePoint(value),
});
