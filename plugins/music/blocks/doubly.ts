import { defineBlock, pluggedBlockId } from '@rbs/plugin-api';
import type { BlockId, Project } from '@rbs/plugin-api';

// The interval name plugged into a doubly, looking through any doubly between them, so doubly twice goes on from doubly once.
function pluggedIntervalName(project: Project, doubly: BlockId): string {
  const id = pluggedBlockId(project.blocks[doubly]?.slots?.interval);
  const block = id === undefined ? undefined : project.blocks[id];
  if (id === undefined || block === undefined) return '';
  if (block.name === 'music.doubly') return pluggedIntervalName(project, id);
  const name = block.slots?.interval;
  return block.name === 'music.interval-name' && typeof name === 'string' ? name : '';
}

export default defineBlock({
  name: 'doubly',
  palette: 'intervals',
  shape: 'value',
  gives: 'number',
  slots: { interval: { type: 'number', default: 2 } },
  // A doubly augmented interval is one semitone wider than the augmented one, a doubly diminished one a semitone narrower.
  // No other interval name has a doubly form, so those and plain numbers go twice as far.
  run(ctx, { interval }) {
    const name = pluggedIntervalName(ctx.program.read(), ctx.block);
    if (name.startsWith('augmented-')) return interval + 1;
    if (name.startsWith('diminished-')) return interval - 1;
    return interval * 2;
  },
});
