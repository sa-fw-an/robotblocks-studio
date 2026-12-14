import type {
  MeterNumbers,
  Score,
  ScoreChange,
  ScoreKey,
  ScoreMeter,
  ScorePart,
  WrittenNote,
} from '../score/services';
import {
  drumIdsOf,
  isDrumPart,
  lineNameDirections,
  midiInstruments,
  scoreInstruments,
} from './musicxml-drums';
import type { DrumIds } from './musicxml-drums';
import { directionsAfter, directionsBefore, noteElements, tiedSounds } from './musicxml-notes';
import { xmlText } from './xml-text';

// No DOCTYPE: its address would be a link outside the app, and notation programs know the file by its root element.
const XML_HEAD = '<?xml version="1.0" encoding="UTF-8"?>';
// The modes MusicXML names. Others are written as the major or minor key that gives their signature.
const MUSICXML_MODES = [
  'major',
  'minor',
  'ionian',
  'dorian',
  'phrygian',
  'lydian',
  'mixolydian',
  'aeolian',
  'locrian',
];
const CLEF_ELEMENTS: Record<ScorePart['clef'], string> = {
  treble: '<clef><sign>G</sign><line>2</line></clef>',
  bass: '<clef><sign>F</sign><line>4</line></clef>',
  'bass-8vb':
    '<clef><sign>F</sign><line>4</line><clef-octave-change>-1</clef-octave-change></clef>',
  'treble-8va':
    '<clef><sign>G</sign><line>2</line><clef-octave-change>1</clef-octave-change></clef>',
  percussion: '<clef><sign>percussion</sign></clef>',
  'percussion-line':
    '<clef><sign>percussion</sign></clef><staff-details><staff-lines>1</staff-lines></staff-details>',
};
const QUARTERS_PER_WHOLE = 4;

function partId(index: number): string {
  return `P${String(index + 1)}`;
}

function greatestCommonDivisor(first: number, second: number): number {
  return second === 0 ? first : greatestCommonDivisor(second, first % second);
}

// The fewest divisions of a quarter note that give every note in the part a whole number of them.
function divisionsOf(part: ScorePart): number {
  let wholeBottom = 1;
  for (const measure of part.measures) {
    for (const note of measure.notes) {
      const bottom = note.length.bottom;
      wholeBottom = (wholeBottom * bottom) / greatestCommonDivisor(wholeBottom, bottom);
    }
  }
  return wholeBottom / greatestCommonDivisor(wholeBottom, QUARTERS_PER_WHOLE);
}

function musicXmlMode(mode: string): string {
  if (MUSICXML_MODES.includes(mode)) return mode;
  return mode.includes('minor') ? 'minor' : 'major';
}

function keyElement(key: ScoreKey): string {
  return `<key><fifths>${String(key.fifths)}</fifths><mode>${musicXmlMode(key.mode)}</mode></key>`;
}

function timeElement(meter: ScoreMeter, meterNumbers: MeterNumbers): string {
  const { top, bottom } = meterNumbers(meter);
  return `<time><beats>${String(top)}</beats><beat-type>${String(bottom)}</beat-type></time>`;
}

function attributes(part: ScorePart, divisions: number, meterNumbers: MeterNumbers): string {
  const key = isDrumPart(part) ? '' : keyElement(part.key);
  const time = timeElement(part.meter, meterNumbers);
  return `<attributes><divisions>${String(divisions)}</divisions>${key}${time}${CLEF_ELEMENTS[part.clef]}</attributes>`;
}

function tempoDirection(tempo: number): string {
  const bpm = String(Math.round(tempo));
  return `<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${bpm}</per-minute></metronome></direction-type><sound tempo="${bpm}"/></direction>`;
}

// A change in the middle of a part comes just before its note: new attributes, then the tempo.
function changeElements(
  change: ScoreChange | undefined,
  part: ScorePart,
  meterNumbers: MeterNumbers,
): string[] {
  if (change === undefined) return [];
  const key = change.key === undefined || isDrumPart(part) ? '' : keyElement(change.key);
  const time = change.meter === undefined ? '' : timeElement(change.meter, meterNumbers);
  const elements = key + time === '' ? [] : [`<attributes>${key}${time}</attributes>`];
  return change.tempo === undefined ? elements : [...elements, tempoDirection(change.tempo)];
}

/** What every note of a part is written with: its divisions, drum ids, percussion-line names and the score service's meter rule. */
type PartWriting = {
  divisions: number;
  drumIds: DrumIds;
  names: string[][];
  meterNumbers: MeterNumbers;
};

function noteLines(
  note: WrittenNote,
  part: ScorePart,
  tiedBefore: readonly string[],
  writing: PartWriting,
) {
  const { divisions, drumIds } = writing;
  return [
    ...changeElements(note.change, part, writing.meterNumbers),
    ...directionsBefore(note.marks),
    ...noteElements({ note, tiedBefore, divisions, drumIds }),
    ...directionsAfter(note.marks),
  ];
}

// The first bar carries the part's clef, key, meter and, in the first part, the tempo.
function partElement(
  part: ScorePart,
  index: number,
  tempo: number,
  meterNumbers: MeterNumbers,
): string[] {
  const divisions = divisionsOf(part);
  const drumIds = drumIdsOf(part, partId(index));
  const names = lineNameDirections(part);
  const writing: PartWriting = { divisions, drumIds, names, meterNumbers };
  let tiedBefore: string[] = [];
  const measures = part.measures.map((measure, measureIndex) => {
    const opening = measureIndex === 0 ? [attributes(part, divisions, meterNumbers)] : [];
    if (measureIndex === 0 && index === 0) opening.push(tempoDirection(tempo));
    const notes = measure.notes.flatMap((note, place) => {
      const name = writing.names[measureIndex]?.[place] ?? '';
      const elements = noteLines(note, part, tiedBefore, writing);
      tiedBefore = tiedSounds(note);
      return name === '' ? elements : [name, ...elements];
    });
    const isLast = measureIndex === part.measures.length - 1;
    // A pickup bar is bar 0, marked implicit so it is not counted (MusicXML's anacrusis).
    const number = part.pickup === undefined ? measureIndex + 1 : measureIndex;
    const implicit = part.pickup !== undefined && measureIndex === 0 ? ' implicit="yes"' : '';
    const barline = isLast
      ? ['<barline location="right"><bar-style>light-heavy</bar-style></barline>']
      : [];
    return [
      `    <measure number="${String(number)}"${implicit}>`,
      ...[...opening, ...notes, ...barline].map((line) => `      ${line}`),
      '    </measure>',
    ];
  });
  return [`  <part id="${partId(index)}">`, ...measures.flat(), '  </part>'];
}

function partListEntry(part: ScorePart, index: number): string {
  const id = partId(index);
  const ids = drumIdsOf(part, id);
  const instruments = scoreInstruments(part, ids) + midiInstruments(part, ids);
  return `    <score-part id="${id}"><part-name>${xmlText(part.name)}</part-name>${instruments}</score-part>`;
}

/** Writes a score as a MusicXML 4.0 file, which notation programs like MuseScore open. `meterNumbers` is the score service's. */
export function writeMusicXml(score: Score, meterNumbers: MeterNumbers): string {
  const lines = [
    XML_HEAD,
    // An XML comment may not hold two dashes in a row.
    ...score.rounded.map((line) => `<!-- ${line.replaceAll('--', '- -')} -->`),
    '<score-partwise version="4.0">',
    `  <work><work-title>${xmlText(score.title)}</work-title></work>`,
    '  <identification><encoding><software>RobotBlocks Studio</software></encoding></identification>',
    '  <part-list>',
    ...score.parts.map(partListEntry),
    '  </part-list>',
    ...score.parts.flatMap((part, index) => partElement(part, index, score.tempo, meterNumbers)),
    '</score-partwise>',
  ];
  return `${lines.join('\n')}\n`;
}
