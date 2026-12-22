import { defineBlock } from '@rbs/plugin-api';
import { NEW_NAME_SLOT } from '../block-slots';
import type { ChordNote } from '../chords';
import musicMemory from '../memory';
import { runMouthWith } from '../run-mouth-with';

export default defineBlock({
  name: 'define-chord',
  palette: 'intervals',
  shape: 'holder',
  slots: { name: NEW_NAME_SLOT },
  mouths: ['do'],
  // The chord notes inside are collected. `chord` and `arpeggio` can then use the chord by its name.
  *run(ctx, { name }) {
    const collected: ChordNote[] = [];
    const signal = yield* runMouthWith(ctx, 'definingChord', collected);
    const thread = ctx.memory(musicMemory);
    if (collected.length > 0) thread.chords = { ...thread.chords, [name]: collected };
    return signal;
  },
});
