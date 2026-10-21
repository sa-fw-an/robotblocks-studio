import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'not',
  palette: 'boolean',
  shape: 'yes-no',
  slots: { value: { type: 'yes-no', default: false } },
  run: (_ctx, { value }) => !value,
});
