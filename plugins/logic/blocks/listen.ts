import { defineBlock } from '@rbs/plugin-api';
import { ACTION_NAME_SLOT, findAction } from '../actions';
import { BROADCAST_NAME_SLOT, startListener } from '../broadcasts';
import memory from '../memory';
import { isSameName } from '../names';

export default defineBlock({
  name: 'listen',
  palette: 'action',
  shape: 'command',
  slots: { event: BROADCAST_NAME_SLOT, action: ACTION_NAME_SLOT },
  // v3's "on event do action": from now on each broadcast of the event runs the action as this
  // stack's turtle. A new listen for the same event on the same stack replaces the old one, as in v3.
  run(ctx, { event, action }) {
    findAction(ctx, action);
    const home = ctx.thread.home;
    const shared = ctx.sharedMemory(memory);
    const others = shared.listeners.filter(
      (listener) => listener.home !== home || !isSameName(listener.event, event),
    );
    shared.listeners = [...others, { event, action, home }];
    const { time, names } = shared.latestBroadcasts;
    const isHeardNow = time === ctx.now() && names.some((name) => isSameName(name, event));
    if (isHeardNow) startListener(ctx, { action, home });
  },
});
