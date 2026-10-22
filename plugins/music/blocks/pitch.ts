import { defineBlock } from '@rbs/plugin-api';
import type { BlockCtx } from '@rbs/plugin-api';
import { addHertz, addPitch } from '../add-pitch';
import { PITCH_SLOT } from '../block-slots';
import musicMemory from '../memory';
import { C4_SEMITONE, pitchFromSemitone } from '../pitch-hertz';
import type { PitchValue } from '../pitch-names';
import { tuningForBlock } from '../pitch-for-blocks';
import { readPitch } from '../pitch-value';
import { addToNote } from '../play-note';
import { playerForBlock } from '../player';
import { semitoneOfDegree, withinOctave } from '../scales';

// v3 reads a number up to 12 as a degree of the key's scale, and a number from 27.5 to 4186.01 as hertz; others play 392 (v3 PitchBlocks.js).
const HIGHEST_DEGREE = 12;
const LOWEST_HERTZ = 27.5;
const HIGHEST_HERTZ = 4186.01;
const HERTZ_INSTEAD = 392;
const DEGREE_INSTEAD = 7;
const DEGREE_OCTAVE = 4;

// As in v3, the octave is 4 whatever the key, so degree 4 of G major is C4, below the tonic G4.
function pitchOfDegree(ctx: BlockCtx, number: number): PitchValue {
  const degree = (number < 1 ? DEGREE_INSTEAD : Math.round(number)) - 1;
  const tuning = tuningForBlock(ctx);
  const notes = tuning.scale.offsets.length;
  const octaves = Math.floor(degree / notes);
  const step = withinOctave(semitoneOfDegree(degree - octaves * notes, tuning.scale));
  const name = pitchFromSemitone(C4_SEMITONE + step, 'letters', tuning).name;
  return { name, octave: DEGREE_OCTAVE + octaves };
}

function hertzOfNumber(number: number): number {
  return number >= LOWEST_HERTZ && number <= HIGHEST_HERTZ ? number : HERTZ_INSTEAD;
}

export default defineBlock({
  name: 'pitch',
  palette: 'pitch',
  shape: 'command',
  slots: { pitch: PITCH_SLOT },
  belongsInside: ['music.note'],
  *run(ctx, { pitch }) {
    const read = readPitch(pitch);
    if (read === undefined) return ctx.fail('notPitch', { value: pitch });
    const player = playerForBlock(ctx);
    const thread = ctx.memory(musicMemory);
    const named =
      typeof read === 'number' && read <= HIGHEST_DEGREE ? pitchOfDegree(ctx, read) : read;
    yield* addToNote(player, (note) => {
      if (typeof named === 'number') addHertz(player.settings, thread, note, hertzOfNumber(named));
      else addPitch(player.settings, thread, note, named);
    });
  },
});
