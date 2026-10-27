import { defineBlock } from '@rbs/plugin-api';
import { ACTION_CALL_SLOTS, runAction } from '../actions';
import memory from '../memory';

export default defineBlock({
  name: 'do',
  palette: 'action',
  shape: 'command',
  slots: ACTION_CALL_SLOTS,
  // The call ends at `stop` or `return` inside the action, so their signals stop here (06 §6.3).
  *run(ctx, { name, inputs }) {
    // Like v3, a `do` given no inputs passes on the inputs of the action call it sits in.
    const callerInputs = ctx.memory(memory).calls.at(-1) ?? [];
    yield* runAction(ctx, name, inputs.length > 0 ? inputs : callerInputs);
  },
});
