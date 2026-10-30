import { defineBlock } from '@rbs/plugin-api';
import { playedNotesMemory } from '../pitch-for-blocks';
import { FIRST_PITCH } from '../pitch-names';

export default defineBlock({
  name: 'current-pitch',
  palette: 'pitch',
  shape: 'value',
  gives: 'music.pitch',
  // Inside a note it is that note's first pitch once one is added, since a note's drawing happens as the note plays.
  // An on-every-beat helper reads its owner's notes.
  run(ctx) {
    const thread = playedNotesMemory(ctx);
    return thread.building?.firstPitch ?? thread.lastPitch ?? FIRST_PITCH;
  },
});
