import { defineBlock } from '@rbs/plugin-api';
import type { BlockCtx } from '@rbs/plugin-api';
import { PITCH_MEASURERS } from '../block-slots';
import musicMemory from '../memory';
import { addPitchFromBlock, tuningForBlock } from '../pitch-for-blocks';
import { semitoneOf } from '../pitch-hertz';
import { FIRST_PITCH, SOLFEGE } from '../pitch-names';

// How many octaves each choice is from the one nearest the last note.
const OCTAVES_AWAY: Record<string, number> = { current: 0, next: 1, previous: -1 };

// The octave that puts this name closest to the last note as written, sol 4 before any.
// Six semitones is as far up as down, so then the last note's own octave, tried first, wins.
function nearestOctave(ctx: BlockCtx, name: string): number {
  const tuning = tuningForBlock(ctx);
  const last = ctx.memory(musicMemory).lastWrittenPitch ?? FIRST_PITCH;
  const lastSemitone = semitoneOf(last, tuning) ?? 0;
  let nearest = { octave: last.octave, distance: Infinity };
  for (const octave of [last.octave, last.octave - 1, last.octave + 1]) {
    const semitone = semitoneOf({ name, octave }, tuning);
    if (semitone === undefined) return ctx.fail('notPitch', { value: name });
    const distance = Math.abs(semitone - lastSemitone);
    if (distance < nearest.distance) nearest = { octave, distance };
  }
  return nearest.octave;
}

export default defineBlock({
  name: 'relative-pitch',
  palette: 'pitch',
  shape: 'command',
  // Do is nearest above sol 4, so this plays sol 4 then do 5.
  example: {
    name: 'logic.start',
    inside: {
      do: [
        { name: 'music.note', inside: { do: [{ name: 'music.pitch' }] } },
        { name: 'music.note', inside: { do: [{ name: 'music.relative-pitch' }] } },
      ],
    },
  },
  slots: {
    name: { type: 'dropdown', default: 'do', options: SOLFEGE },
    octave: { type: 'dropdown', default: 'current', options: Object.keys(OCTAVES_AWAY) },
  },
  belongsInside: ['music.note', ...PITCH_MEASURERS],
  // A tune written this way keeps its shape from any first note: no octave numbers to work out.
  *run(ctx, { name, octave }) {
    const octavesAway = OCTAVES_AWAY[octave];
    if (octavesAway === undefined) return ctx.fail('notChoice', { value: octave });
    yield* addPitchFromBlock(ctx, { name, octave: nearestOctave(ctx, name) + octavesAway });
  },
});
