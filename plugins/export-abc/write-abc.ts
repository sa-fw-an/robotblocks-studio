import type {
  MeterNumbers,
  Score,
  ScoreChange,
  ScoreKey,
  ScoreMeter,
  ScorePart,
} from '../score/services';
import { lyricLines } from './abc-lyrics';
import { abcText, measureText, UNIT_BOTTOM } from './abc-notes';
import type { PartPlace } from './abc-notes';

// The modes ABC names, and the ending each takes after the tonic.
const MODE_ENDINGS: Record<string, string> = {
  major: '',
  ionian: '',
  minor: 'm',
  aeolian: 'm',
  dorian: 'Dor',
  phrygian: 'Phr',
  lydian: 'Lyd',
  mixolydian: 'Mix',
  locrian: 'Loc',
};
const ACCIDENTAL_ENDINGS: Record<number, string> = {
  [-2]: 'bb',
  [-1]: 'b',
  0: '',
  1: '#',
  2: '##',
};
const CLEFS: Record<ScorePart['clef'], string> = {
  treble: 'treble',
  bass: 'bass',
  'bass-8vb': 'bass-8',
  'treble-8va': 'treble+8',
  percussion: 'perc',
  'percussion-line': 'perc stafflines=1',
};
// ABC players sound each note under an octave clef an octave from where it is written.
const OCTAVES_WRITTEN_ABOVE: Partial<Record<ScorePart['clef'], number>> = {
  'bass-8vb': 1,
  'treble-8va': -1,
};
const BARS_PER_LINE = 4;

// A mode ABC has no name for is written in the major or minor key that gives its signature.
function keyField(key: ScoreKey): string {
  const ending = MODE_ENDINGS[key.mode] ?? (key.mode.includes('minor') ? 'm' : '');
  return key.tonic.step + (ACCIDENTAL_ENDINGS[key.tonic.alter] ?? '') + ending;
}

function meterField(meter: ScoreMeter, meterNumbers: MeterNumbers): string {
  const { top, bottom } = meterNumbers(meter);
  return `[M:${String(top)}/${String(bottom)}]`;
}

// The clef goes with the key, since a key change alone may set the clef back to treble.
function keyFieldWithClef(key: ScoreKey, clef: ScorePart['clef']): string {
  return `[K:${keyField(key)} clef=${CLEFS[clef]}]`;
}

// A change in the middle of a part is written as inline fields just before its note.
function changeFields(
  change: ScoreChange,
  clef: ScorePart['clef'],
  meterNumbers: MeterNumbers,
): string {
  const fields = [
    change.key === undefined ? '' : keyFieldWithClef(change.key, clef),
    change.meter === undefined ? '' : meterField(change.meter, meterNumbers),
    change.tempo === undefined ? '' : `[Q:1/4=${String(Math.round(change.tempo))}]`,
  ];
  return fields.join('');
}

function voiceLine(part: ScorePart, index: number): string {
  const name = part.name === '' ? '' : ` name="${abcText(part.name)}"`;
  return `V:${String(index + 1)} clef=${CLEFS[part.clef]}${name}`;
}

function partBody(part: ScorePart, index: number, meterNumbers: MeterNumbers): string {
  const place: PartPlace = {
    key: part.key,
    changeFields: (change) => changeFields(change, part.clef, meterNumbers),
    isPercussionLine: part.clef === 'percussion-line',
    octavesWrittenAbove: OCTAVES_WRITTEN_ABOVE[part.clef] ?? 0,
    shownName: '',
  };
  const bars = part.measures.map((measure) => measureText(measure, place));
  const lines: string[] = [];
  for (let first = 0; first < bars.length; first += BARS_PER_LINE) {
    const isLastLine = first + BARS_PER_LINE >= bars.length;
    lines.push(
      `${bars.slice(first, first + BARS_PER_LINE).join(' | ')}${isLastLine ? ' |]' : ' |'}`,
      ...lyricLines(part.measures.slice(first, first + BARS_PER_LINE)),
    );
  }
  const head = `${meterField(part.meter, meterNumbers)} ${keyFieldWithClef(part.key, part.clef)}`;
  return [`[V:${String(index + 1)}] ${head}`, ...lines].join('\n');
}

/** Writes a score as ABC text: one voice for each part, each bar ending in a bar line. `meterNumbers` is the score service's. */
export function writeAbc(score: Score, meterNumbers: MeterNumbers): string {
  const firstKey = score.parts[0]?.key;
  const header = [
    'X:1',
    ...score.rounded.map((line) => `% ${line}`),
    `T:${abcText(score.title)}`,
    `L:1/${String(UNIT_BOTTOM)}`,
    `Q:1/4=${String(Math.round(score.tempo))}`,
    ...score.parts.map(voiceLine),
    `K:${firstKey === undefined ? 'C' : keyField(firstKey)}`,
  ];
  return `${[...header, ...score.parts.map((part, index) => partBody(part, index, meterNumbers))].join('\n')}\n`;
}
