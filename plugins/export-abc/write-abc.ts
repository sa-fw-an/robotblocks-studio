import type { Score, ScoreKey, ScorePart } from '../score/services';
import { measureText, UNIT_BOTTOM } from './abc-notes';

// The modes ABC names, and the ending each takes after the tonic (v3 abc.js ABC_MODES).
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
  percussion: 'perc',
};
const BARS_PER_LINE = 4;

// A mode ABC has no name for is written in the major or minor key that gives its signature.
function keyField(key: ScoreKey): string {
  const ending = MODE_ENDINGS[key.mode] ?? (key.mode.includes('minor') ? 'm' : '');
  return key.tonic.step + (ACCIDENTAL_ENDINGS[key.tonic.alter] ?? '') + ending;
}

// ABC has no escape for % (it starts a comment), so it becomes the full-width ％ (v3 abc.js abcAnnotation).
function abcText(text: string): string {
  return text
    .replace(/%/g, '％')
    .replace(/"/g, "'")
    .replace(/[\r\n]+/g, ' ');
}

function voiceLine(part: ScorePart, index: number): string {
  const name = part.name === '' ? '' : ` name="${abcText(part.name)}"`;
  return `V:${String(index + 1)} clef=${CLEFS[part.clef]}${name}`;
}

function partBody(part: ScorePart, index: number): string {
  const meter = `[M:${String(part.meter.beatsPerBar)}/${String(part.meter.beatValue.bottom)}]`;
  const bars = part.measures.map((measure) => measureText(measure, part.key));
  const lines: string[] = [];
  for (let first = 0; first < bars.length; first += BARS_PER_LINE) {
    const isLastLine = first + BARS_PER_LINE >= bars.length;
    lines.push(
      `${bars.slice(first, first + BARS_PER_LINE).join(' | ')}${isLastLine ? ' |]' : ' |'}`,
    );
  }
  // The clef goes with the key too, since a key change alone may set the clef back to treble.
  const key = `[K:${keyField(part.key)} clef=${CLEFS[part.clef]}]`;
  return [`[V:${String(index + 1)}] ${meter} ${key}`, ...lines].join('\n');
}

/** Writes a score as ABC text: one voice for each part, each bar ending in a bar line (11 §6.2). */
export function writeAbc(score: Score): string {
  const firstKey = score.parts[0]?.key;
  const header = [
    'X:1',
    `T:${abcText(score.title)}`,
    `L:1/${String(UNIT_BOTTOM)}`,
    `Q:1/4=${String(Math.round(score.tempo))}`,
    ...score.parts.map(voiceLine),
    `K:${firstKey === undefined ? 'C' : keyField(firstKey)}`,
  ];
  return `${[...header, ...score.parts.map(partBody)].join('\n')}\n`;
}
