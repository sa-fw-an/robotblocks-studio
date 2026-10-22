import type { Score, ScoreKey, ScorePart } from '../score/services';
import { noteElements, xmlText } from './musicxml-notes';

const XML_HEAD = [
  '<?xml version="1.0" encoding="UTF-8" standalone="no"?>',
  '<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">',
];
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
  percussion: '<clef><sign>percussion</sign></clef>',
};
const QUARTERS_PER_WHOLE = 4;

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

function keyElement(key: ScoreKey): string {
  const mode = MUSICXML_MODES.includes(key.mode)
    ? key.mode
    : key.mode.includes('minor')
      ? 'minor'
      : 'major';
  return `<key><fifths>${String(key.fifths)}</fifths><mode>${mode}</mode></key>`;
}

function attributes(part: ScorePart, divisions: number): string {
  const time = `<time><beats>${String(part.meter.beatsPerBar)}</beats><beat-type>${String(part.meter.beatValue.bottom)}</beat-type></time>`;
  const key = part.clef === 'percussion' ? '' : keyElement(part.key);
  return `<attributes><divisions>${String(divisions)}</divisions>${key}${time}${CLEF_ELEMENTS[part.clef]}</attributes>`;
}

function tempoDirection(tempo: number): string {
  const bpm = String(Math.round(tempo));
  return `<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${bpm}</per-minute></metronome></direction-type><sound tempo="${bpm}"/></direction>`;
}

// The first bar carries the part's clef, key, meter and, in the first part, the tempo.
function partElement(part: ScorePart, index: number, tempo: number): string[] {
  const divisions = divisionsOf(part);
  let wasTied = false;
  const measures = part.measures.map((measure, measureIndex) => {
    const opening = measureIndex === 0 ? [attributes(part, divisions)] : [];
    if (measureIndex === 0 && index === 0) opening.push(tempoDirection(tempo));
    const notes = measure.notes.flatMap((note) => {
      const elements = noteElements(note, wasTied, divisions);
      wasTied = note.isTiedToNext;
      return elements;
    });
    const isLast = measureIndex === part.measures.length - 1;
    const barline = isLast
      ? ['<barline location="right"><bar-style>light-heavy</bar-style></barline>']
      : [];
    return [
      `    <measure number="${String(measureIndex + 1)}">`,
      ...[...opening, ...notes, ...barline].map((line) => `      ${line}`),
      '    </measure>',
    ];
  });
  return [`  <part id="P${String(index + 1)}">`, ...measures.flat(), '  </part>'];
}

function partListEntry(part: ScorePart, index: number): string {
  return `    <score-part id="P${String(index + 1)}"><part-name>${xmlText(part.name)}</part-name></score-part>`;
}

/** Writes a score as a MusicXML 4.0 file, which notation programs like MuseScore open (11 §6.2). */
export function writeMusicXml(score: Score): string {
  const lines = [
    ...XML_HEAD,
    '<score-partwise version="4.0">',
    `  <work><work-title>${xmlText(score.title)}</work-title></work>`,
    '  <identification><encoding><software>RobotBlocks Studio</software></encoding></identification>',
    '  <part-list>',
    ...score.parts.map(partListEntry),
    '  </part-list>',
    ...score.parts.flatMap((part, index) => partElement(part, index, score.tempo)),
    '</score-partwise>',
  ];
  return `${lines.join('\n')}\n`;
}
