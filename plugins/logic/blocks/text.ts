import { defineBlock } from '@rbs/plugin-api';

// A plain value block: it shows only its words.
export default defineBlock({
  name: 'text',
  palette: 'extras',
  shape: 'value',
  gives: 'text',
  plain: true,
  slots: { value: { type: 'text', default: 'text' } },
  run: (_ctx, { value }) => value,
});
