import { defineBlock } from '@rbs/plugin-api';
import { readVariable, VARIABLE_NAME_SLOT } from '../variables';

export default defineBlock({
  name: 'get',
  palette: 'boxes',
  shape: 'value',
  gives: 'anything',
  slots: { name: VARIABLE_NAME_SLOT },
  run: (ctx, { name }) => readVariable(ctx, name),
});
