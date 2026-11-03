/** A drum note head's shape, by MusicXML's names: `normal` is round, `x` a cross. */
type DrumHead = 'normal' | 'x' | 'diamond' | 'triangle';

type StaffDrum = { step: string; octave: number; head: DrumHead; drum: string };

// The standard drum key (the Percussive Arts Society's, in Gould's "Behind Bars"), as the sheet
// music exporters write it. Where two sounds share a place and head, the first is read.
const STAFF_DRUMS: StaffDrum[] = [
  { step: 'F', octave: 4, head: 'normal', drum: 'kick' },
  { step: 'A', octave: 4, head: 'normal', drum: 'floor-tom' },
  { step: 'C', octave: 5, head: 'normal', drum: 'snare' },
  { step: 'C', octave: 5, head: 'x', drum: 'clap' },
  { step: 'D', octave: 5, head: 'normal', drum: 'tom' },
  { step: 'E', octave: 5, head: 'triangle', drum: 'cow-bell' },
  { step: 'F', octave: 5, head: 'diamond', drum: 'ride-bell' },
  { step: 'G', octave: 5, head: 'x', drum: 'hi-hat' },
  { step: 'A', octave: 5, head: 'x', drum: 'crash' },
  { step: 'B', octave: 5, head: 'diamond', drum: 'splash' },
];
// A place the drum key doesn't use plays the kick, as an unknown General MIDI drum key does.
const DEFAULT_DRUM = 'kick';

/** The kit sound written at this place on a drum staff, with this head (or `normal` when the file
 * gives none), by the standard drum key. A head the key doesn't use there reads as any sound there. */
export function drumOnStaff(step: string, octave: number, head: string): string {
  const atPlace = STAFF_DRUMS.filter((drum) => drum.step === step && drum.octave === octave);
  const withHead = atPlace.find((drum) => drum.head === head);
  return (withHead ?? atPlace[0])?.drum ?? DEFAULT_DRUM;
}
