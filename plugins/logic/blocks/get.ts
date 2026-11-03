import { defineBlock } from '@rbs/plugin-api';
import { readVariable, VARIABLE_NAME_SLOT } from '../variables';

export default defineBlock({
  name: 'get',
  palette: 'boxes',
  shape: 'value',
  // The box holds 5, so 5 + 1 prints 6.
  example: {
    name: 'logic.start',
    inside: {
      do: [
        { name: 'logic.set', slots: { value: 5 } },
        {
          name: 'logic.print',
          plugged: {
            value: {
              name: 'logic.plus',
              slots: { right: 1 },
              plugged: { left: { name: 'logic.get' } },
            },
          },
        },
      ],
    },
  },
  gives: 'anything',
  slots: { name: VARIABLE_NAME_SLOT },
  run: (ctx, { name }) => readVariable(ctx, name),
});
