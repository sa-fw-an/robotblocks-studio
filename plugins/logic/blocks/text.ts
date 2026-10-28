import { defineBlock } from '@rbs/plugin-api';

// v3's text block (MediaBlocks.js), a plain value block: it shows only its words (04 §4.4).
export default defineBlock({
  name: 'text',
  palette: 'extras',
  shape: 'value',
  gives: 'text',
  plain: true,
  slots: { value: { type: 'text', default: 'text' } },
  run: (_ctx, { value }) => value,
});
