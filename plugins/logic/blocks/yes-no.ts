import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'yes-no',
  palette: 'boolean',
  shape: 'yes-no',
  slots: { value: { type: 'yes-no', default: true } },
  run: (_ctx, { value }) => value,
});
