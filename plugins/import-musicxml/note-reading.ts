import { addFractions } from '@rbs/plugin-api';
import type { WrittenPitch } from '../import-song/services';
import { concertPitch } from './concert-pitch';
import { moveTo, wholeNotes } from './part-reading';
import type { PartReading } from './part-reading';
import { childNamed, childNumber, childrenNamed, childText } from './xml-elements';

type DrumSound = { key: number; drum: string };

// Middle C's octave, for a pitch that leaves its octave out.
const MIDDLE_OCTAVE = 4;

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

// A drum is known by its General MIDI drum key, else by its place on the staff and its head.
function drumSound(reading: PartReading, note: Element): DrumSound {
  const { tools } = reading;
  const midiKey = drumKeyOf(reading, note);
  if (midiKey !== undefined) return { key: midiKey, drum: tools.drumOf(midiKey) };
  const { step, octave } = staffPlace(note);
  const head = childText(note, 'notehead') || 'normal';
  const key = tools.writtenPitch(step, 0, octave)?.key ?? 0;
  return { key, drum: tools.drumOnStaff(step, octave, head) };
}

function noteSound(reading: PartReading, note: Element): WrittenPitch | DrumSound | undefined {
  if (reading.isDrums) return drumSound(reading, note);
  const pitch = childNamed(note, 'pitch');
  return pitch === undefined ? undefined : pitchedSound(reading, pitch);
}

/** Reads one `<note>`: a chord's later notes start with the note before; others start where the
 * measure has got to, and move it on. A rest or a cue note only takes time; a grace note takes none. */
export function readNote(reading: PartReading, note: Element): void {
  if (childNamed(note, 'grace') !== undefined) return;
  const length = wholeNotes(reading, childNumber(note, 'duration'));
  const isChord = childNamed(note, 'chord') !== undefined;
  const start = isChord ? reading.lastStart : reading.at;
  if (!isChord) {
    reading.lastStart = reading.at;
    moveTo(reading, addFractions(reading.at, length));
  }
  if (childNamed(note, 'rest') !== undefined || childNamed(note, 'cue') !== undefined) return;
  const sound = noteSound(reading, note);
  if (sound === undefined) return;
  reading.music.notes.push({ start, length, ...sound, isTiedToNext: isTiedOn(note) });
}
