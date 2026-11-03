import { defineBlock } from '@rbs/plugin-api';
import { VARIABLE_NAME_SLOT, writeVariable } from '../variables';

export default defineBlock({
  name: 'set',
  palette: 'boxes',
  shape: 'command',
  // Puts 5 in the box, then prints it.
  example: {
    name: 'logic.start',
    inside: {
      do: [
        { name: 'logic.set', slots: { value: 5 } },
        { name: 'logic.print', plugged: { value: { name: 'logic.get' } } },
      ],
    },
  },
  slots: { name: VARIABLE_NAME_SLOT, value: { type: 'anything', default: 0 } },
  run(ctx, { name, value }) {
    writeVariable(ctx, name, value);
  },
});
