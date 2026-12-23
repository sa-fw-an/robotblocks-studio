import { defineBlock } from '@rbs/plugin-api';
import type { BlockCtx } from '@rbs/plugin-api';
import { addHertz, addPitch } from '../add-pitch';
import { PITCH_MEASURERS, PITCH_SLOT } from '../block-slots';
import type { PitchValue } from '../pitch-names';
import { tuningForBlock } from '../pitch-for-blocks';
import { readPitch } from '../pitch-value';
import { addToNote } from '../play-note';
import { playerForBlock } from '../player';
import { pitchAtPlace } from '../scale-places';
import { semitoneOfDegree } from '../scales';

// A number up to 12 is a degree of the key's scale, and a number from 27.5 to 4186.01 is hertz; others play 392.
const HIGHEST_DEGREE = 12;
const LOWEST_HERTZ = 27.5;
const HIGHEST_HERTZ = 4186.01;
const HERTZ_INSTEAD = 392;
const DEGREE_INSTEAD = 7;
const TONIC_OCTAVE = 4;

// The tonic is in octave 4 and the degrees go up from it, so degree 4 of G major is C5, not C4 below the tonic.
function pitchOfDegree(ctx: BlockCtx, number: number): PitchValue {
  const degree = (number < 1 ? DEGREE_INSTEAD : Math.round(number)) - 1;
  const tuning = tuningForBlock(ctx);
  const startOfOctave = TONIC_OCTAVE * tuning.scale.offsets.length;
  return pitchAtPlace(semitoneOfDegree(startOfOctave + degree, tuning.scale), 'letters', tuning);
}

function hertzOfNumber(number: number): number {
  return number >= LOWEST_HERTZ && number <= HIGHEST_HERTZ ? number : HERTZ_INSTEAD;
}

export default defineBlock({
  name: 'pitch',
  palette: 'pitch',
  shape: 'command',
  // Three pitches in one note play together, as a chord.
  example: {
    name: 'music.note',
    slots: { value: '1/2' },
    inside: {
      do: [
        { name: 'music.pitch', slots: { pitch: { name: 'do', octave: 4 } } },
        { name: 'music.pitch', slots: { pitch: { name: 'mi', octave: 4 } } },
        { name: 'music.pitch' },
      ],
    },
  },
  slots: { pitch: PITCH_SLOT },
  // Inside the drums plugin's `map-pitch-to-drum`, a pitch names what the drum plays for.
  belongsInside: ['music.note', 'music.define-mode', 'drums.map-pitch-to-drum', ...PITCH_MEASURERS],
  *run(ctx, { pitch }) {
    const read = readPitch(pitch);
    if (read === undefined) return ctx.fail('notPitch', { value: pitch });
    const player = playerForBlock(ctx);
    const named =
      typeof read === 'number' && read <= HIGHEST_DEGREE ? pitchOfDegree(ctx, read) : read;
    yield* addToNote(player, (note) => {
      if (typeof named === 'number') addHertz(player, note, hertzOfNumber(named));
      else addPitch(player, note, named);
    });
  },
});
