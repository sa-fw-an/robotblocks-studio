import { defineBlock } from '@rbs/plugin-api';
import { ACTION_CALL_SLOTS, runAction } from '../actions';

export default defineBlock({
  name: 'do',
  palette: 'action',
  shape: 'command',
  slots: ACTION_CALL_SLOTS,
  // The call ends at `stop` or `return` inside the action, so their signals stop here (06 §6.3).
  *run(ctx, { name, inputs }) {
    yield* runAction(ctx, name, inputs);
  },
});
