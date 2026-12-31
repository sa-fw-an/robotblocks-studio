import { makeFraction } from '@rbs/plugin-api';
import type { SongBar } from '../import-song/services';
import { giveTimedMarks } from './note-marks';
import { playLastGraces, readNote } from './note-reading';
import { readMeasureMark } from './part-reading';
import type { PartReading, ReaderTools } from './part-reading';
import type { ScorePart } from './score-parts';
import { childText, holds } from './xml-elements';

/** A part's measures as music, in the file's order, and whether it is a drum part. */
export type PartMusic = { part: ScorePart; isDrums: boolean; measures: SongBar[] };

// MusicXML counts every duration in divisions; a file that never says how many is read as 1 a quarter note.
const DEFAULT_DIVISIONS = 1;
const NO_TIME = makeFraction(0, 1);

// A part is drums when it plays on MIDI's drum channel, has a percussion clef, or has unpitched notes.
function isDrumPart(part: ScorePart): boolean {
  if (part.info.isDrumChannel) return true;
  return part.measures.some((measure) => {
    if (measure === undefined) return false;
    const signs = [...measure.getElementsByTagName('clef')].map((clef) => childText(clef, 'sign'));
    return signs.includes('percussion') || holds(measure, 'unpitched');
  });
}

// Our exporter writes a percussion line as a staff with one line.
function isOneLinePart(part: ScorePart): boolean {
  return part.measures.some((measure) => {
    if (measure === undefined) return false;
    const lines = [...measure.getElementsByTagName('staff-details')];
    return lines.some((details) => childText(details, 'staff-lines') === '1');
  });
}

function readMeasure(reading: PartReading, measure: Element | undefined): SongBar {
  reading.music = { notes: [], changes: [], length: NO_TIME };
  reading.at = NO_TIME;
  reading.lastStart = NO_TIME;
  reading.graces = undefined;
  reading.lastNotes = [];
  reading.volumeMarks = [];
  reading.hairpinMarks = [];
  for (const child of measure?.children ?? []) {
    if (child.tagName === 'backup') playLastGraces(reading);
    if (child.tagName === 'note') readNote(reading, child);
    else readMeasureMark(reading, child);
  }
  playLastGraces(reading);
  giveTimedMarks(reading);
  return reading.music;
}

/** Reads every measure of a part, carrying its divisions, transposition and key on from measure to measure. */
export function readPartMusic(part: ScorePart, tools: ReaderTools): PartMusic {
  const isDrums = isDrumPart(part);
  const reading: PartReading = {
    info: part.info,
    isDrums,
    isOneLineStaff: isOneLinePart(part),
    tools,
    divisions: DEFAULT_DIVISIONS,
    transpose: undefined,
    at: NO_TIME,
    lastStart: NO_TIME,
    graceTime: NO_TIME,
    graces: undefined,
    lastNotes: [],
    volume: undefined,
    volumeMarks: [],
    hairpin: undefined,
    hairpinMarks: [],
    music: { notes: [], changes: [], length: NO_TIME },
  };
  return { part, isDrums, measures: part.measures.map((measure) => readMeasure(reading, measure)) };
}
