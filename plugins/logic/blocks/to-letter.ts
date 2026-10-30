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
      rules: { max: LARGEST_LETTER_NUMBER, whole: true },
    },
  },
  // Below 1 means "no letter", like key code 0 before any key is pressed (as in Music Blocks v3).
  run: (_ctx, { value }) => (value < 1 ? '' : String.fromCodePoint(value)),
});
