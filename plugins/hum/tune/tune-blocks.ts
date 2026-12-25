import { greatestCommonDivisor } from '@rbs/plugin-api';
import type { NewBlock } from '@rbs/plugin-api';
import type { TuneNote } from './snap-lengths';

/** Names a key, by semitones above C0, as a pitch slot saves it. */
type SpellPitch = (semitones: number) => { name: string; octave: number };

const SIXTEENTHS_PER_WHOLE_NOTE = 16;

/** A length as a note value slot saves it: 4 sixteenths is `1/4`, 16 is `1/1`. */
export function lengthText(sixteenths: number): string {
  const shared = greatestCommonDivisor(sixteenths, SIXTEENTHS_PER_WHOLE_NOTE);
  return [sixteenths, SIXTEENTHS_PER_WHOLE_NOTE].map((part) => String(part / shared)).join('/');
}

function noteBlock({ semitone, sixteenths }: TuneNote, spell: SpellPitch): NewBlock {
  const inside: NewBlock =
    semitone === undefined
      ? { name: 'music.rest' }
      : { name: 'music.pitch', slots: { pitch: spell(semitone) } };
  return {
    name: 'music.note',
    slots: { value: lengthText(sixteenths) },
    inside: { do: [inside] },
  };
}

/** The blocks that play the tune: a `note` for each note or rest, after a `set-tempo` when it has a tempo of its own. */
export function tuneBlocks(
  notes: readonly TuneNote[],
  ownTempo: number | undefined,
  spell: SpellPitch,
): NewBlock[] {
  const blocks = notes.map((note) => noteBlock(note, spell));
  if (ownTempo === undefined) return blocks;
  const slots = { bpm: ownTempo, 'beat-value': '1/4' };
  return [{ name: 'music.set-tempo', slots }, ...blocks];
}
