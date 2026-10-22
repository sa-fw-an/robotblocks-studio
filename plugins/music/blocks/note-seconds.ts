import { defineBlock, makeFraction } from '@rbs/plugin-api';
import { collectNote, emptyNote, playSecondsNote } from '../play-note';
import { playerForBlock } from '../player';

// It has no note value, so the `note-value` block gives 0 inside it.
const NO_NOTE_VALUE = makeFraction(0, 1);

export default defineBlock({
  name: 'note-seconds',
  palette: 'rhythm',
  shape: 'holder',
  slots: {
    seconds: { type: 'number', default: 0.5, rules: { more: 0 }, quickPicks: [0.25, 0.5, 1, 2] },
  },
  mouths: ['do'],
  // Like `note`, but its length is in seconds, so the tempo doesn't change it (v3's note in milliseconds).
  *run(ctx, { seconds }) {
    const built = emptyNote(NO_NOTE_VALUE);
    const signal = yield* collectNote(ctx, built);
    yield* playSecondsNote(playerForBlock(ctx), built, seconds);
    return signal;
  },
});
