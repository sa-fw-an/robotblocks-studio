import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';
import { MODE_NAMES } from '../modes';
import { KEY_NAMES } from '../scales';

export default defineBlock({
  name: 'set-key',
  palette: 'intervals',
  shape: 'command',
  // In G major, scale degree 1 is G.
  example: {
    name: 'logic.start',
    inside: {
      do: [
        { name: 'music.set-key', slots: { key: 'G' } },
        {
          name: 'music.note',
          inside: { do: [{ name: 'music.scale-degree', slots: { degree: 1 } }] },
        },
      ],
    },
  },
  slots: {
    key: { type: 'dropdown', default: 'C', options: KEY_NAMES },
    mode: { type: 'dropdown', default: 'major', options: MODE_NAMES },
  },
  // The key decides scale steps, intervals and, with movable do, what `do` means (11 §5.5).
  run(ctx, { key, mode }) {
    ctx.memory(musicMemory).key = { tonic: key, mode };
    ctx.send('music.keyChanged', { thread: ctx.thread.id, key, mode });
  },
});
