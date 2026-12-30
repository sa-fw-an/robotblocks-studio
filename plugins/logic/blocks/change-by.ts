import { defineBlock } from '@rbs/plugin-api';
import { addNumbers } from '../number-maths';
import { readNumberValue } from '../values';
import { readVariable, VARIABLE_NAME_SLOT, writeVariable } from '../variables';

export default defineBlock({
  name: 'change-by',
  palette: 'boxes',
  shape: 'command',
  // The box starts at 1, goes up by 1, and 2 is printed.
  example: {
    name: 'logic.start',
    inside: {
      do: [
        { name: 'logic.set', slots: { value: 1 } },
        { name: 'logic.change-by' },
        { name: 'logic.print', plugged: { value: { name: 'logic.get' } } },
      ],
    },
  },
  slots: {
    name: VARIABLE_NAME_SLOT,
    by: { type: 'fraction', default: 1, quickPicks: [-1, 1, 2, 10] },
  },
  run(ctx, { name, by }) {
    const current = readNumberValue(readVariable(ctx, name));
    if (current === undefined) return ctx.fail('variableNotNumber', { name });
    writeVariable(ctx, name, addNumbers(current, by));
  },
});
