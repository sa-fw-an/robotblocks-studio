import { addFractions, makeFraction, subtractFractions } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type { WrittenPitch } from '../import-song/services';
import { concertPitch } from './concert-pitch';
import { noteLyrics } from './note-lyrics';
import { dynamicsVolume, hasArticulation } from './note-marks';
import { moveTo, wholeNotes } from './part-reading';
import type { NoteSound, PartReading } from './part-reading';
import { childNamed, childNumber, childrenNamed, childText } from './xml-elements';

type DrumSound = { key: number; drum: string };

// Middle C's octave, for a pitch that leaves its octave out.
const MIDDLE_OCTAVE = 4;
const NO_TIME = makeFraction(0, 1);
// The bottom of each written note `<type>`'s length in whole notes, like 8 for an eighth note.
const TYPE_BOTTOMS = new Map([
  ['whole', 1],
  ['half', 2],
  ['quarter', 4],
  ['eighth', 8],
  ['16th', 16],
  ['32nd', 32],
  ['64th', 64],
  ['128th', 128],
]);
// Music writes at most a few dots; more is a broken file.
const MOST_DOTS = 4;

// `<tie>` says how the note sounds; `<tied>` only how it is drawn, but some files write only that.
function isTiedOn(note: Element): boolean {
  const drawn = childrenNamed(note, 'notations').flatMap((each) => childrenNamed(each, 'tied'));
  return [...childrenNamed(note, 'tie'), ...drawn].some(
    (tie) => tie.getAttribute('type') === 'start',
  );
}

// A transposing instrument's written pitch is read as the pitch it sounds.
function pitchedSound(reading: PartReading, pitch: Element): WrittenPitch | undefined {
  const written = {
    step: childText(pitch, 'step'),
    alter: childNumber(pitch, 'alter') ?? 0,
    octave: childNumber(pitch, 'octave') ?? MIDDLE_OCTAVE,
  };
  const sounding = concertPitch(written, reading.transpose);
  return reading.tools.writtenPitch(sounding.step, sounding.alter, sounding.octave);
}

// The note's own instrument, or a part's one instrument, names its drum key.
function drumKeyOf(reading: PartReading, note: Element): number | undefined {
  const keys = reading.info.drumKeys;
  const id = childNamed(note, 'instrument')?.getAttribute('id');
  if (id !== undefined && id !== null) return keys.get(id);
  return keys.size === 1 ? [...keys.values()][0] : undefined;
}

// Where a drum note sits on the staff: an `<unpitched>` note's display place, or a pitch's.
function staffPlace(note: Element): { step: string; octave: number } {
  const unpitched = childNamed(note, 'unpitched');
  if (unpitched !== undefined) {
    const octave = childNumber(unpitched, 'display-octave') ?? MIDDLE_OCTAVE;
    return { step: childText(unpitched, 'display-step'), octave };
  }
  const pitch = childNamed(note, 'pitch');
  if (pitch === undefined) return { step: '', octave: MIDDLE_OCTAVE };
  return { step: childText(pitch, 'step'), octave: childNumber(pitch, 'octave') ?? MIDDLE_OCTAVE };
}

// A drum is known by its General MIDI drum key, else by its place on the staff and its head. With a
// key, the place still picks between drums that share it, like the clang and the splash.
function drumSound(reading: PartReading, note: Element): DrumSound {
  const { tools } = reading;
  const { step, octave } = staffPlace(note);
  const head = childText(note, 'notehead') || 'normal';
  const placed = tools.drumOnStaff(step, octave, head, reading.isOneLineStaff);
  const midiKey = drumKeyOf(reading, note);
  if (midiKey !== undefined) return { key: midiKey, drum: tools.drumOfKeyAt(midiKey, placed) };
  const key = tools.writtenPitch(step, 0, octave)?.key ?? 0;
  return { key, drum: placed };
}

function noteSound(reading: PartReading, note: Element): NoteSound | undefined {
  if (reading.isDrums) return drumSound(reading, note);
  const pitch = childNamed(note, 'pitch');
  return pitch === undefined ? undefined : pitchedSound(reading, pitch);
}

// A written `<type>` and its dots, like a dotted eighth's 3/16, or undefined when the note gives no type.
function writtenLength(note: Element): Fraction | undefined {
  const bottom = TYPE_BOTTOMS.get(childText(note, 'type'));
  if (bottom === undefined) return undefined;
  const dots = Math.min(childrenNamed(note, 'dot').length, MOST_DOTS);
  return makeFraction(2 ** (dots + 1) - 1, bottom * 2 ** dots);
}

// A grace note waits for the note it leads to. A `<chord/>` grace sounds with the grace before it.
function waitGrace(reading: PartReading, note: Element): void {
  const isSlashed = childNamed(note, 'grace')?.getAttribute('slash') === 'yes';
  const waiting = reading.graces ?? { isSlashed, graces: [] };
  reading.graces = waiting;
  const sound = noteSound(reading, note);
  const sounds = sound === undefined ? [] : [sound];
  const last = waiting.graces.at(-1);
  if (childNamed(note, 'chord') !== undefined && last !== undefined) last.sounds.push(...sounds);
  else waiting.graces.push({ sounds, written: writtenLength(note) });
}

// The waiting grace notes play from the main note's start, as `graceLengths` says. Gives the time they take.
function playGraces(reading: PartReading, mainLength: Fraction): Fraction {
  const waiting = reading.graces;
  reading.graces = undefined;
  if (waiting === undefined) return NO_TIME;
  const written = waiting.graces.map((grace) => grace.written);
  const lengths = reading.tools.graceLengths(mainLength, { isSlashed: waiting.isSlashed, written });
  let start = reading.at;
  waiting.graces.forEach((grace, index) => {
    const length = lengths[index] ?? NO_TIME;
    for (const sound of grace.sounds) reading.music.notes.push({ start, length, ...sound });
    start = addFractions(start, length);
  });
  return subtractFractions(start, reading.at);
}

// A note that isn't a chord's later note starts where the measure has got to, after its grace
// notes, and moves the measure on. Grace notes before a rest are left out.
function startNote(reading: PartReading, length: Fraction, isSilent: boolean): void {
  if (isSilent) reading.graces = undefined;
  reading.graceTime = playGraces(reading, length);
  reading.lastStart = addFractions(reading.at, reading.graceTime);
  moveTo(reading, addFractions(reading.at, length));
}

/** Reads one `<note>`: a chord's later notes start with the note before; others start where the
 * measure has got to, and move it on. A rest or a cue note only takes time; a grace note waits. */
export function readNote(reading: PartReading, note: Element): void {
  if (childNamed(note, 'grace') !== undefined) {
    waitGrace(reading, note);
    return;
  }
  const length = wholeNotes(reading, childNumber(note, 'duration'));
  const isSilent = childNamed(note, 'rest') !== undefined || childNamed(note, 'cue') !== undefined;
  if (childNamed(note, 'chord') === undefined) startNote(reading, length, isSilent);
  if (isSilent) return;
  const sound = noteSound(reading, note);
  if (sound === undefined) return;
  // A dynamics mark written on the note holds from this note's start on.
  const volume = dynamicsVolume(note, reading.tools);
  if (volume !== undefined) reading.volumeMarks.push({ at: reading.lastStart, value: volume });
  const played = { start: reading.lastStart, length: subtractFractions(length, reading.graceTime) };
  const marks = {
    isTiedToNext: isTiedOn(note),
    isStaccato: hasArticulation(note, 'staccato'),
    isAccented: hasArticulation(note, 'accent'),
  };
  const lyrics = noteLyrics(note);
  const words = lyrics.length === 0 ? {} : { lyrics };
  reading.music.notes.push({ ...played, ...sound, ...marks, ...words });
}
