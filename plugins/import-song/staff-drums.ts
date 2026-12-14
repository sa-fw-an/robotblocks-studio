/** A drum note head's shape, by MusicXML's names: `normal` is round, `x` a cross. */
type DrumHead = 'normal' | 'x' | 'diamond' | 'triangle';

type StaffDrum = { step: string; octave: number; head: DrumHead; drum: string };

// The standard drum key (the Percussive Arts Society's, in Gould's "Behind Bars"), as the sheet music
// exporters write it. Sounds written alike, like the kick and the heavy kick, read as the one listed.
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
// The places only a five-line drum kit staff reads. A one-line percussion staff writes every sound
// on B4, so it reads none of these and keeps playing the kick there.
const KIT_STAFF_DRUMS: StaffDrum[] = [
  { step: 'D', octave: 4, head: 'x', drum: 'pedal-hi-hat' },
  { step: 'B', octave: 4, head: 'normal', drum: 'low-tom' },
  { step: 'E', octave: 5, head: 'normal', drum: 'high-tom' },
];
// A place the drum key doesn't use plays the kick, as an unknown General MIDI drum key does.
const DEFAULT_DRUM = 'kick';

/** The kit sound at this place on a drum staff with this head, by the standard drum key. An empty
 * head, or one the key doesn't use there, reads as the first sound there. */
export function drumOnStaff(
  step: string,
  octave: number,
  head: string,
  isOneLineStaff: boolean,
): string {
  const drumKey = isOneLineStaff ? STAFF_DRUMS : [...STAFF_DRUMS, ...KIT_STAFF_DRUMS];
  const atPlace = drumKey.filter((drum) => drum.step === step && drum.octave === octave);
  const withHead = atPlace.find((drum) => drum.head === head);
  return (withHead ?? atPlace[0])?.drum ?? DEFAULT_DRUM;
}
