import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'return',
  palette: 'action',
  shape: 'end',
  slots: { value: { type: 'anything', default: 0 } },
  run: (_ctx, { value }) => ({ return: value }),
});
