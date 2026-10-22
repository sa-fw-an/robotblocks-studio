import { defineBlock } from '@rbs/plugin-api';
import { addToNote } from '../play-note';
import { playerForBlock } from '../player';

export default defineBlock({
  name: 'rest',
  palette: 'rhythm',
  shape: 'command',
  belongsInside: ['music.note'],
  // A note with nothing to play is silent for its length; outside a note, a rest lasts 1/4 (11 §9).
  *run(ctx) {
    yield* addToNote(playerForBlock(ctx), () => undefined);
  },
});
