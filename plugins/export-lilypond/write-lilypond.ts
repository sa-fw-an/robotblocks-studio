import type { Fraction } from '@rbs/plugin-api';
import type {
  HairpinKind,
  MeterNumbers,
  NoteMarks,
  Score,
  ScoreChange,
  ScoreKey,
  ScoreMeter,
  ScorePart,
  ScorePitch,
  WrittenNote,
} from '../score/services';
import { drumStaffSettings, isDrumPart, lineNames } from './lilypond-drums';

const LILYPOND_VERSION = '2.24.0';
// LilyPond's plain `c` is C3; each ' goes an octave up and each , an octave down.
const PLAIN_OCTAVE = 3;
const SHARPS = ['', 'is', 'isis'];
const FLATS = ['', 'es', 'eses'];
// LilyPond's clef names; an octave clef keeps the notes at their sounding pitch. Drum staffs write no clef.
const CLEF_NAMES: Record<ScorePart['clef'], string> = {
  treble: 'treble',
  bass: 'bass',
  'bass-8vb': 'bass_8',
  'treble-8va': 'treble^8',
  percussion: 'percussion',
  'percussion-line': 'percussion',
};
// The modes LilyPond knows by name. Others are written as major or minor.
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

// Inside a LilyPond string only \ and " are special.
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

function isTiedPitch(note: WrittenNote, place: number): boolean {
  return note.tiedPitches?.includes(place) === true;
}

// A pitch of a chord tied on its own carries its tie inside the brackets: <c'~ e'>4.
function soundName(note: WrittenNote): string {
  const names = [...note.pitches.map(pitchName), ...note.drums.map((drum) => drum.lilypondName)];
  if (names.length === 0) return 'r';
  if (names.length === 1) return names[0] ?? 'r';
  const marked = names.map((name, place) => (isTiedPitch(note, place) ? `${name}~` : name));
  return `<${marked.join(' ')}>`;
}

// A single note's tie goes after it, as a whole chord's does: c'4 ~.
function isTiedAfter(note: WrittenNote): boolean {
  const isSingle = note.pitches.length + note.drums.length === 1;
  return note.isTiedToNext || (isSingle && isTiedPitch(note, 0));
}

function lilypondMode(mode: string): string {
  if (LILYPOND_MODES.includes(mode)) return mode;
  return mode.includes('minor') ? 'minor' : 'major';
}

function keyText(key: ScoreKey): string {
  return `\\key ${alterName(key.tonic.step, key.tonic.alter)} \\${lilypondMode(key.mode)}`;
}

function meterText(meter: ScoreMeter, meterNumbers: MeterNumbers): string {
  const { top, bottom } = meterNumbers(meter);
  return `\\time ${String(top)}/${String(bottom)}`;
}

// LilyPond only takes a whole number of beats per minute.
function tempoText(tempo: number): string {
  return `\\tempo 4 = ${String(Math.round(tempo))}`;
}

// A change in the middle of a part is written just before its note; a drum staff has no key.
function changeText(
  change: ScoreChange | undefined,
  part: ScorePart,
  meterNumbers: MeterNumbers,
): string {
  if (change === undefined) return '';
  const words = [
    change.key === undefined || isDrumPart(part) ? '' : keyText(change.key),
    change.meter === undefined ? '' : meterText(change.meter, meterNumbers),
    change.tempo === undefined ? '' : tempoText(change.tempo),
  ];
  return words
    .filter((word) => word !== '')
    .map((word) => `${word} `)
    .join('');
}

const HAIRPIN_STARTS: Record<HairpinKind, string> = { crescendo: '\\<', decrescendo: '\\>' };

// Marks: -> for an accent and \staccato after the note, then ( and \< or \> to start a slur or
// hairpin; ) and \! end them on the last note.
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

// A percussion line names its sound above the note, small, where the sound changes.
function nameMarkup(name: string | undefined): string {
  return name === undefined ? '' : `^\\markup \\small ${lilypondString(name)}`;
}

// A whole-bar rest is LilyPond's R, as long as the bar: R1 in 4/4, R1*3/4 in 3/4.
function soundAndDuration(note: WrittenNote): string {
  if (note.isWholeBarRest !== true) {
    return soundName(note) + String(note.value.bottom) + '.'.repeat(note.dots);
  }
  const { top, bottom } = note.length;
  return top === bottom ? 'R1' : `R1*${String(top)}/${String(bottom)}`;
}

// `change` is the note's key, meter and tempo change, already written.
function noteText(note: WrittenNote, change: string, name: string | undefined): string {
  const tie = isTiedAfter(note) ? ' ~' : '';
  const text = soundAndDuration(note) + marksText(note.marks) + nameMarkup(name) + tie;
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

function partHead(
  part: ScorePart,
  tempo: number | undefined,
  meterNumbers: MeterNumbers,
): string[] {
  const head = isDrumPart(part) ? [] : [`\\clef "${CLEF_NAMES[part.clef]}"`, keyText(part.key)];
  head.push(meterText(part.meter, meterNumbers));
  // After the meter, since LilyPond prefers the meter before a partial.
  if (part.pickup !== undefined) head.push(partialText(part.pickup));
  if (tempo !== undefined) head.push(tempoText(tempo));
  return head;
}

/** A name LilyPond accepts for a part: letters only, so `part12` is `partOneTwo`. */
function partIdentifier(index: number): string {
  return `part${String(index + 1).replace(/\d/g, (digit) => DIGIT_WORDS[Number(digit)] ?? '')}`;
}

// Only on a percussion line, and only where the sound changes: the first sound, then each new one.
function namesToShow(part: ScorePart): (string | undefined)[][] {
  let shown = '';
  return part.measures.map((measure) =>
    measure.notes.map((note) => {
      const names = lineNames(note);
      if (part.clef !== 'percussion-line' || names === '' || names === shown) return undefined;
      shown = names;
      return names;
    }),
  );
}

function partMusic(
  part: ScorePart,
  index: number,
  tempo: number | undefined,
  meterNumbers: MeterNumbers,
): string {
  const opening = isDrumPart(part) ? '\\drummode {' : '{';
  const names = namesToShow(part);
  const bars = part.measures.map((measure, bar) => {
    const notes = measure.notes.map((note, place) => {
      const change = changeText(note.change, part, meterNumbers);
      return noteText(note, change, names[bar]?.[place]);
    });
    return `  ${notes.join(' ')} |`;
  });
  const head = partHead(part, tempo, meterNumbers).map((line) => `  ${line}`);
  const lines = [`${partIdentifier(index)} = ${opening}`, ...head, ...bars, '  \\bar "|."', '}'];
  return lines.join('\n');
}

function staffLine(part: ScorePart, index: number): string {
  const staff = isDrumPart(part) ? 'DrumStaff' : 'Staff';
  const name = part.name === '' ? [] : [`instrumentName = ${lilypondString(part.name)}`];
  const settings = [...name, ...(isDrumPart(part) ? drumStaffSettings(part) : [])];
  const withBlock = settings.length === 0 ? '' : `\\with { ${settings.join(' ')} } `;
  return `    \\new ${staff} ${withBlock}\\${partIdentifier(index)}`;
}

/** Writes a score as a LilyPond file: one staff for each part, ready for LilyPond to engrave. `meterNumbers` is the score service's. */
export function writeLilypond(score: Score, meterNumbers: MeterNumbers): string {
  const header = [
    `\\version "${LILYPOND_VERSION}"`,
    ...score.rounded.map((line) => `% ${line}`),
    '',
    '\\header {',
    `  title = ${lilypondString(score.title)}`,
    '  tagline = "Made with RobotBlocks Studio"',
    '}',
  ];
  const parts = score.parts.map((part, index) =>
    partMusic(part, index, index === 0 ? score.tempo : undefined, meterNumbers),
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
