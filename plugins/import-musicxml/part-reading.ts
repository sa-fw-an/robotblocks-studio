import {
  addFractions,
  compareFractions,
  fractionFromNumber,
  makeFraction,
  subtractFractions,
} from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type {
  Hairpin,
  ImportedNote,
  ImportSongService,
  SongBar,
  WrittenPitch,
} from '../import-song/services';
import { readKey, readTranspose } from './concert-pitch';
import { dynamicsVolume, wedgeHairpin } from './note-marks';
import type { TimedMark } from './note-marks';
import type { Transpose } from './concert-pitch';
import type { PartInfo } from './score-parts';
import { childNamed, childNumber, childrenNamed } from './xml-elements';

/** What the MusicXML reader uses of the `import-song` service. */
export type ReaderTools = Pick<
  ImportSongService,
  | 'writtenPitch'
  | 'drumOnStaff'
  | 'drumOf'
  | 'drumOfKeyAt'
  | 'instrumentOf'
  | 'playOrder'
  | 'timeBars'
  | 'graceLengths'
  | 'volumeOf'
>;

/** What a note sounds: a pitch, or in a drum part a drum and its MIDI key. */
export type NoteSound = WrittenPitch | { key: number; drum: string };

/** Grace notes waiting for the note they lead to: slashed or not, and each one's sounds (a grace
 * chord has several) and written length. */
type WaitingGraces = {
  isSlashed: boolean;
  graces: { sounds: NoteSound[]; written: Fraction | undefined }[];
};

/** A part while its measures are read: what holds now, and where the measure being read has got to. */
export type PartReading = {
  info: PartInfo;
  isDrums: boolean;
  isOneLineStaff: boolean;
  tools: ReaderTools;
  // How many divisions make a quarter note; every duration is counted in them.
  divisions: number;
  transpose: Transpose | undefined;
  at: Fraction;
  // Where the last note started, after its grace notes, so a `<chord/>` note starts with it.
  lastStart: Fraction;
  // How much of the last note its grace notes took, so a `<chord/>` note gives the same.
  graceTime: Fraction;
  graces: WaitingGraces | undefined;
  // The last note and its `<chord/>` notes, which grace notes at the end take their time from; empty after a rest.
  lastNotes: ImportedNote[];
  // The volume the measure starts at: the last dynamics mark in time of the measures before.
  volume: number | undefined;
  // The dynamics marks of the measure being read, each at its time.
  volumeMarks: TimedMark<number>[];
  // The hairpin the measure starts under, and the wedges of the measure being read.
  hairpin: Hairpin | undefined;
  hairpinMarks: TimedMark<Hairpin | undefined>[];
  music: SongBar;
};

const QUARTERS_PER_WHOLE = 4;
const NO_TIME = makeFraction(0, 1);
// A meter's numbers past 64 are a broken file, not music.
const LARGEST_METER_NUMBER = 64;
// How many quarter notes each `<beat-unit>` of a metronome mark is.
const BEAT_UNIT_QUARTERS: Record<string, number> = {
  breve: 8,
  whole: 4,
  half: 2,
  quarter: 1,
  eighth: 1 / 2,
  '16th': 1 / 4,
  '32nd': 1 / 8,
};

/** A duration counted in divisions, as whole notes. A duration that isn't a whole number of divisions
 * is the nearest fraction. */
export function wholeNotes(reading: PartReading, duration: number | undefined): Fraction {
  if (duration === undefined || duration <= 0) return NO_TIME;
  const perWhole = QUARTERS_PER_WHOLE * reading.divisions;
  if (Number.isInteger(duration) && Number.isInteger(perWhole)) {
    return makeFraction(duration, perWhole);
  }
  return fractionFromNumber(duration / perWhole);
}

/** Moves to a place in the measure, which reaches at least that far. */
export function moveTo(reading: PartReading, at: Fraction): void {
  reading.at = at;
  if (compareFractions(at, reading.music.length) > 0) reading.music.length = at;
}

// `<beats>` may be a sum, like 3+2.
function beatsOf(beats: Element): number {
  return beats.textContent.split('+').reduce((sum, part) => sum + Number(part), 0);
}

// A meter may have several pairs of beats and beat type, like 3/8 + 2/8 + 3/4. They add up, counted
// in the shortest beat: 11/8.
function readMeter(time: Element): { beats: number; beatValue: Fraction } | undefined {
  if (childNamed(time, 'senza-misura') !== undefined) return undefined;
  const beatTypes = childrenNamed(time, 'beat-type').map((type) => Number(type.textContent));
  const shortest = Math.max(0, ...beatTypes);
  const beats = childrenNamed(time, 'beats').reduce(
    (sum, each, index) => sum + (beatsOf(each) * shortest) / (beatTypes[index] ?? 0),
    0,
  );
  const isMeter = [beats, shortest].every(
    (value) => Number.isInteger(value) && value >= 1 && value <= LARGEST_METER_NUMBER,
  );
  return isMeter ? { beats, beatValue: makeFraction(1, shortest) } : undefined;
}

// The transposition comes first, so a transposing part's key is read as it sounds. A drum part has no key.
function readAttributes(reading: PartReading, attributes: Element): void {
  const divisions = childNumber(attributes, 'divisions');
  if (divisions !== undefined && divisions > 0) reading.divisions = divisions;
  const transpose = childNamed(attributes, 'transpose');
  if (transpose !== undefined) reading.transpose = readTranspose(transpose);
  // A key with a staff number is that staff's own. The song has one key at a time: the top staff's.
  const keyElement = childrenNamed(attributes, 'key').find(
    (each) => (each.getAttribute('number') ?? '1') === '1',
  );
  const key = keyElement === undefined ? undefined : readKey(keyElement, reading.transpose);
  const { changes } = reading.music;
  if (key !== undefined && !reading.isDrums) changes.push({ at: reading.at, kind: 'key', key });
  const time = childNamed(attributes, 'time');
  const meter = time === undefined ? undefined : readMeter(time);
  if (meter !== undefined) changes.push({ at: reading.at, kind: 'meter', ...meter });
}

function metronomeTempo(direction: Element): number | undefined {
  const metronome = direction.getElementsByTagName('metronome')[0];
  if (metronome === undefined) return undefined;
  const units = childrenNamed(metronome, 'beat-unit');
  const quarters = BEAT_UNIT_QUARTERS[units[0]?.textContent.trim() ?? ''];
  const perMinute = childNumber(metronome, 'per-minute');
  if (units.length !== 1 || quarters === undefined || perMinute === undefined) return undefined;
  const dots = childrenNamed(metronome, 'beat-unit-dot').length;
  return perMinute * quarters * (2 - 1 / 2 ** dots);
}

// A `<sound tempo>` says the tempo to play; a metronome mark alone is read when there is none.
function readTempo(reading: PartReading, element: Element): void {
  const sound = element.tagName === 'sound' ? element : childNamed(element, 'sound');
  const soundTempo = Number(sound?.getAttribute('tempo') ?? '');
  const tempo =
    soundTempo > 0 ? soundTempo : element.tagName === 'direction' ? metronomeTempo(element) : 0;
  if (tempo === undefined || !(tempo > 0)) return;
  reading.music.changes.push({ at: reading.at, kind: 'tempo', quartersPerMinute: tempo });
}

// `<offset>` places a direction this many divisions after (or before) where the measure has got to.
function directionTime(reading: PartReading, direction: Element): Fraction {
  const offset = childNumber(direction, 'offset') ?? 0;
  const shift = wholeNotes(reading, Math.abs(offset));
  return offset < 0 ? subtractFractions(reading.at, shift) : addFractions(reading.at, shift);
}

function readDynamics(reading: PartReading, direction: Element): void {
  const at = directionTime(reading, direction);
  const volume = dynamicsVolume(direction, reading.tools);
  if (volume !== undefined) reading.volumeMarks.push({ at, value: volume });
  const hairpin = wedgeHairpin(direction);
  if (hairpin !== null) reading.hairpinMarks.push({ at, value: hairpin });
}

/** Reads what a measure's attributes, directions, backups and forwards say: all but its notes. Grace
 * notes before a forward lead to no note, so they are left out. */
export function readMeasureMark(reading: PartReading, child: Element): void {
  const duration = wholeNotes(reading, childNumber(child, 'duration'));
  if (child.tagName === 'backup' || child.tagName === 'forward') {
    reading.graces = undefined;
    reading.lastNotes = [];
  }
  if (child.tagName === 'backup') {
    const back = subtractFractions(reading.at, duration);
    moveTo(reading, back.top < 0 ? NO_TIME : back);
  }
  if (child.tagName === 'forward') moveTo(reading, addFractions(reading.at, duration));
  if (child.tagName === 'attributes') readAttributes(reading, child);
  if (child.tagName === 'direction' || child.tagName === 'sound') readTempo(reading, child);
  if (child.tagName === 'direction') readDynamics(reading, child);
}
