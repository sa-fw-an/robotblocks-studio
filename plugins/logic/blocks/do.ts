import { defineBlock } from '@rbs/plugin-api';
import { ACTION_CALL_SLOTS, callAction } from '../actions';
import memory from '../memory';

export default defineBlock({
  name: 'do',
  palette: 'action',
  shape: 'command',
  slots: ACTION_CALL_SLOTS,
  // The call ends at `stop` or `return` inside the action, so their signals stop here.
  *run(ctx, { name, inputs }) {
    // A `do` given no inputs passes on the inputs of the action call it sits in.
    const callerInputs = ctx.memory(memory).calls.at(-1)?.inputs ?? [];
    return yield* callAction(ctx, name, inputs.length > 0 ? inputs : callerInputs);
  },
});
