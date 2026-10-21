import { defineBlock } from '@rbs/plugin-api';
import { VARIABLE_NAME_SLOT, writeVariable } from '../variables';

export default defineBlock({
  name: 'set',
  palette: 'boxes',
  shape: 'command',
  slots: { name: VARIABLE_NAME_SLOT, value: { type: 'anything', default: 0 } },
  run(ctx, { name, value }) {
    writeVariable(ctx, name, value);
  },
});
