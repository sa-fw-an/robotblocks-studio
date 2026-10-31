import type { ScoreDrum } from '../score/services';
import type { LiveNote } from './live-score';
import { staffRange } from './staff-layout';
import type { StaffRange } from './staff-layout';

/** The standard drum key's heads: × for cymbals and hi-hats, a diamond for the splash, round for the rest. */
type DrumHeadShape = 'cross' | 'diamond' | 'round';

/** One drum on the drum staff: its note, its instrument and block from the message, its step and its head. */
export type PlannedDrum = {
  note: LiveNote;
  instrument: string;
  block: string;
  step: number;
  shape: DrumHeadShape;
};

/** A thread's drum staff: the steps it shows, and its drums in time order. */
export type DrumStaffPlan = { range: StaffRange; drums: PlannedDrum[] };

/** Where the drum staff puts a drum: the `score` service's `placeDrum`, the exporters' table (11 §6.4). */
export type PlaceDrum = (instrument: string) => ScoreDrum;

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const LETTERS_PER_OCTAVE = 7;
// Sheet music writes every cymbal sound with this short name.
const CYMBAL_SHORT_NAME = 'cymca';
const HI_HAT = 'drums.hi-hat';
const SPLASH = 'drums.splash';

function headShape(instrument: string, place: ScoreDrum): DrumHeadShape {
  if (instrument === SPLASH) return 'diamond';
  if (instrument === HI_HAT || place.shortName === CYMBAL_SHORT_NAME) return 'cross';
  return 'round';
}

/** The step a drum sits on, counted in letters from C0, as a pitch staff counts them. */
export function drumStep(place: ScoreDrum): number {
  return place.octave * LETTERS_PER_OCTAVE + LETTERS.indexOf(place.step);
}

function plannedDrums(note: LiveNote, placeDrum: PlaceDrum): PlannedDrum[] {
  return note.drums.map(({ instrument, block }) => {
    const place = placeDrum(instrument);
    return { note, instrument, block, step: drumStep(place), shape: headShape(instrument, place) };
  });
}

/** Lays out a thread's drums on a drum staff; undefined when it played none, so no staff shows. */
export function planDrumStaff(
  notes: readonly LiveNote[],
  placeDrum: PlaceDrum,
): DrumStaffPlan | undefined {
  const drums = notes.flatMap((note) => plannedDrums(note, placeDrum));
  if (drums.length === 0) return undefined;
  // A drum staff has the five lines of a treble staff, E4 to F5, as drum music writes it.
  const steps = drums.map(({ step }) => step);
  return { range: staffRange('treble', steps), drums };
}
