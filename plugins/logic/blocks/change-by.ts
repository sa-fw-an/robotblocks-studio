import { defineBlock } from '@rbs/plugin-api';
import { addNumbers } from '../number-maths';
import { readNumberValue } from '../values';
import { readVariable, VARIABLE_NAME_SLOT, writeVariable } from '../variables';

export default defineBlock({
  name: 'change-by',
  palette: 'boxes',
  shape: 'command',
  slots: { name: VARIABLE_NAME_SLOT, by: { type: 'fraction', default: 1 } },
  run(ctx, { name, by }) {
    const current = readNumberValue(readVariable(ctx, name));
    if (current === undefined) return ctx.fail('variableNotNumber', { name });
    writeVariable(ctx, name, addNumbers(current, by));
  },
});
