import type { Score, ScoreKey, ScorePart, ScorePitch, WrittenNote } from '../score/services';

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

function noteText(note: WrittenNote): string {
  const duration = String(note.value.bottom) + '.'.repeat(note.dots);
  const text = soundName(note) + duration + (note.isTiedToNext ? ' ~' : '');
  const tuplet = note.tuplet;
  if (tuplet === undefined) return text;
  const opening = `\\tuplet ${String(tuplet.actual)}/${String(tuplet.normal)} { `;
  if (tuplet.place === 'only') return `${opening}${text} }`;
  if (tuplet.place === 'first') return opening + text;
  return tuplet.place === 'last' ? `${text} }` : text;
}

function keyText(key: ScoreKey): string {
  const mode = LILYPOND_MODES.includes(key.mode)
    ? key.mode
    : key.mode.includes('minor')
      ? 'minor'
      : 'major';
  return `\\key ${alterName(key.tonic.step, key.tonic.alter)} \\${mode}`;
}

function partHead(part: ScorePart, tempo: number | undefined): string[] {
  const meter = `\\time ${String(part.meter.beatsPerBar)}/${String(part.meter.beatValue.bottom)}`;
  const head = part.clef === 'percussion' ? [] : [`\\clef "${part.clef}"`, keyText(part.key)];
  head.push(meter);
  if (tempo !== undefined) head.push(`\\tempo 4 = ${String(Math.round(tempo))}`);
  return head;
}

/** A name LilyPond accepts for a part: letters only, so `part12` is `partOneTwo`. */
function partIdentifier(index: number): string {
  return `part${String(index + 1).replace(/\d/g, (digit) => DIGIT_WORDS[Number(digit)] ?? '')}`;
}

function partMusic(part: ScorePart, index: number, tempo: number | undefined): string {
  const opening = part.clef === 'percussion' ? '\\drummode {' : '{';
  const bars = part.measures.map((measure) => `  ${measure.notes.map(noteText).join(' ')} |`);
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
