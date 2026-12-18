import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';
import { choiceByName, findNamedTemperament } from '../named-temperaments';
import { pitchOfSlot, tuningForBlock } from '../pitch-for-blocks';
import { settingsOf } from '../player';
import { readCustomTemperament } from '../settings';
import { CUSTOM_TEMPERAMENT, ratiosOf, TEMPERAMENT_NAMES } from '../temperaments';

export default defineBlock({
  name: 'set-temperament',
  palette: 'intervals',
  shape: 'command',
  slots: {
    temperament: { type: 'dropdown', default: 'equal', options: TEMPERAMENT_NAMES },
    base: { type: 'music.pitch', default: { name: 'C', octave: 4 } },
  },
  // From here on, this thread's pitches are tuned in this temperament, counted from the base pitch.
  // A text block plugged in names one of the project's named temperaments.
  run(ctx, { temperament, base }) {
    const named = findNamedTemperament(ctx.program.read(), temperament);
    const custom = named ?? readCustomTemperament(settingsOf(ctx));
    if (ratiosOf(named === undefined ? temperament : CUSTOM_TEMPERAMENT, custom) === undefined) {
      return ctx.fail('notTemperament', { value: temperament });
    }
    const basePitch = pitchOfSlot(ctx, base, tuningForBlock(ctx));
    ctx.memory(musicMemory).temperament = choiceByName(ctx.program.read(), temperament, basePitch);
  },
});
