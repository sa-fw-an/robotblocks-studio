import { defineBlock } from '@rbs/plugin-api';
import { ACTION_CALL_SLOTS, runAction } from '../actions';
import { readReturnValue } from '../signals';

export default defineBlock({
  name: 'calc',
  palette: 'action',
  shape: 'value',
  gives: 'anything',
  slots: ACTION_CALL_SLOTS,
  *run(ctx, { name, inputs }) {
    const signal = yield* runAction(ctx, name, inputs);
    const value = readReturnValue(signal);
    if (value === undefined) return ctx.fail('noReturnValue', { name });
    return value;
  },
});
