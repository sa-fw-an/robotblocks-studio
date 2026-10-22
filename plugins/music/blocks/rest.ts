import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'rest',
  palette: 'rhythm',
  shape: 'command',
  belongsInside: ['music.note'],
  // It adds nothing, so a note with only a rest is silent for its length. As in v3, outside a note it does nothing and takes no time.
  run() {
    return undefined;
  },
});
