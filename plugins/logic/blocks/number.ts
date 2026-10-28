import { defineBlock } from '@rbs/plugin-api';

// v3's number block (NumberBlocks.js), a plain value block: it shows only its number (04 §4.4).
export default defineBlock({
  name: 'number',
  palette: 'number',
  shape: 'value',
  gives: 'number',
  plain: true,
  slots: { value: { type: 'number', default: 100 } },
  run: (_ctx, { value }) => value,
});
