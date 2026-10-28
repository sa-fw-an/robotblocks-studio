import type { Fraction } from '@rbs/plugin-api';
import type {
  HairpinKind,
  NoteMarks,
  Score,
  ScoreChange,
  ScoreKey,
  ScoreMeter,
  ScorePart,
  ScorePitch,
  WrittenNote,
} from '../score/services';

const LILYPOND_VERSION = '2.24.0';
// LilyPond's plain `c` is C3; each ' goes an octave up and each , an octave down.
const PLAIN_OCTAVE = 3;
const SHARPS = ['', 'is', 'isis'];
const FLATS = ['', 'es', 'eses'];
// The modes LilyPond knows by name (v3 lilypond.js). Others are written as major or minor.
const LILYPOND_MODES = [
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
const DIGIT_WORDS = [
  'Zero',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
];

// Inside a LilyPond string only \ and " are special (v3 lilypond.js escapeLilypondString).
function lilypondString(text: string): string {
  return `"${text.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

function alterName(step: string, alter: number): string {
  const name = alter < 0 ? (FLATS[-alter] ?? '') : (SHARPS[alter] ?? '');
  return step.toLowerCase() + name;
}

function octaveMarks(octave: number): string {
  const shift = octave - PLAIN_OCTAVE;
  return shift > 0 ? "'".repeat(shift) : ','.repeat(-shift);
}

function pitchName(pitch: ScorePitch): string {
  return alterName(pitch.step, pitch.alter) + octaveMarks(pitch.octave);
}

function soundName(note: WrittenNote): string {
  const names = [...note.pitches.map(pitchName), ...note.drums.map((drum) => drum.shortName)];
  if (names.length === 0) return 'r';
  return names.length === 1 ? (names[0] ?? 'r') : `<${names.join(' ')}>`;
}

function keyText(key: ScoreKey): string {
  const mode = LILYPOND_MODES.includes(key.mode)
    ? key.mode
    : key.mode.includes('minor')
      ? 'minor'
      : 'major';
  return `\\key ${alterName(key.tonic.step, key.tonic.alter)} \\${mode}`;
}

function meterText(meter: ScoreMeter): string {
  return `\\time ${String(meter.beatsPerBar)}/${String(meter.beatValue.bottom)}`;
}

// LilyPond only takes a whole number of beats per minute (v3 lilypond.js).
function tempoText(tempo: number): string {
  return `\\tempo 4 = ${String(Math.round(tempo))}`;
}

// A change in the middle of a part is written just before its note, as v3 does; a drum staff has no key.
function changeText(change: ScoreChange | undefined, part: ScorePart): string {
  if (change === undefined) return '';
  const words = [
    change.key === undefined || part.clef === 'percussion' ? '' : keyText(change.key),
    change.meter === undefined ? '' : meterText(change.meter),
    change.tempo === undefined ? '' : tempoText(change.tempo),
  ];
  return words
    .filter((word) => word !== '')
    .map((word) => `${word} `)
    .join('');
}

const HAIRPIN_STARTS: Record<HairpinKind, string> = { crescendo: '\\<', decrescendo: '\\>' };

// v3's marks: -> for an accent and \staccato after the note, then ( and \< or \> to start a slur or
// hairpin; ) and \! end them on the last note (v3 lilypond.js).
function marksText(marks: NoteMarks | undefined): string {
  if (marks === undefined) return '';
  const words = [
    marks.isStaccato === true ? '\\staccato' : '',
    marks.dynamic === undefined ? '' : `\\${marks.dynamic}`,
    marks.slur === 'start' ? '(' : '',
    marks.hairpinStart === undefined ? '' : HAIRPIN_STARTS[marks.hairpinStart],
    marks.slur === 'end' ? ')' : '',
    marks.hairpinEnd === undefined ? '' : '\\!',
  ];
  const accent = marks.isAccented === true ? '->' : '';
  return accent + words.map((word) => (word === '' ? '' : ` ${word}`)).join('');
}

function noteText(note: WrittenNote, part: ScorePart): string {
  const duration = String(note.value.bottom) + '.'.repeat(note.dots);
  const tie = note.isTiedToNext ? ' ~' : '';
  const text = soundName(note) + duration + marksText(note.marks) + tie;
  const change = changeText(note.change, part);
  const tuplet = note.tuplet;
  if (tuplet === undefined) return change + text;
  const opening = `${change}\\tuplet ${String(tuplet.actual)}/${String(tuplet.normal)} { `;
  if (tuplet.place === 'only') return `${opening}${text} }`;
  if (tuplet.place === 'first') return opening + text;
  return tuplet.place === 'last' ? `${change}${text} }` : change + text;
}

// LilyPond wants the pickup's length as a note length, times a count when it isn't one note: 3/8 is `8*3`.
function partialText(pickup: Fraction): string {
  const count = pickup.top === 1 ? '' : `*${String(pickup.top)}`;
  return `\\partial ${String(pickup.bottom)}${count}`;
}

function partHead(part: ScorePart, tempo: number | undefined): string[] {
  const head = part.clef === 'percussion' ? [] : [`\\clef "${part.clef}"`, keyText(part.key)];
  head.push(meterText(part.meter));
  // After the meter, as v3 writes it, since LilyPond prefers the meter before a partial.
  if (part.pickup !== undefined) head.push(partialText(part.pickup));
  if (tempo !== undefined) head.push(tempoText(tempo));
  return head;
}

/** A name LilyPond accepts for a part: letters only, so `part12` is `partOneTwo`. */
function partIdentifier(index: number): string {
  return `part${String(index + 1).replace(/\d/g, (digit) => DIGIT_WORDS[Number(digit)] ?? '')}`;
}

function partMusic(part: ScorePart, index: number, tempo: number | undefined): string {
  const opening = part.clef === 'percussion' ? '\\drummode {' : '{';
  const bars = part.measures.map(
    (measure) => `  ${measure.notes.map((note) => noteText(note, part)).join(' ')} |`,
  );
  const head = partHead(part, tempo).map((line) => `  ${line}`);
  const lines = [`${partIdentifier(index)} = ${opening}`, ...head, ...bars, '  \\bar "|."', '}'];
  return lines.join('\n');
}

function staffLine(part: ScorePart, index: number): string {
  const staff = part.clef === 'percussion' ? 'DrumStaff' : 'Staff';
  const name = part.name === '' ? '' : `\\with { instrumentName = ${lilypondString(part.name)} } `;
  return `    \\new ${staff} ${name}\\${partIdentifier(index)}`;
}

/** Writes a score as a LilyPond file: one staff for each part, ready for LilyPond to engrave (11 §6.2). */
export function writeLilypond(score: Score): string {
  const header = [
    `\\version "${LILYPOND_VERSION}"`,
    '',
    '\\header {',
    `  title = ${lilypondString(score.title)}`,
    '  tagline = "Made with RobotBlocks Studio"',
    '}',
  ];
  const parts = score.parts.map((part, index) =>
    partMusic(part, index, index === 0 ? score.tempo : undefined),
  );
  const staves = score.parts.map(staffLine);
  const scoreBlock = [
    '\\score {',
    '  <<',
    ...staves,
    '  >>',
    '  \\layout { }',
    '  \\midi { }',
    '}',
  ];
  return `${[header.join('\n'), ...parts, scoreBlock.join('\n')].join('\n\n')}\n`;
}
