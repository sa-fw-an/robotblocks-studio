import type { ScorePart } from '../score/services';
import { drumStaffSettings, isDrumPart } from './lilypond-drums';

/** What the user can choose for a LilyPond file: header words, whether it plays as MIDI, and whether each pitch part gets a guitar tablature staff too. An empty title is the score's title and an empty tagline is the usual one; other empty words are left out. */
export type LilypondOptions = {
  title: string;
  author: string;
  dedication: string;
  copyright: string;
  tagline: string;
  includesMidi: boolean;
  includesTablature: boolean;
};

/** No header words but the score's title, MIDI on, no tablature. */
export const DEFAULT_OPTIONS: LilypondOptions = {
  title: '',
  author: '',
  dedication: '',
  copyright: '',
  tagline: '',
  includesMidi: true,
  includesTablature: false,
};

// LilyPond's clef names; an octave clef keeps the notes at their sounding pitch. Drum staffs write no clef.
const CLEF_NAMES: Record<ScorePart['clef'], string> = {
  treble: 'treble',
  bass: 'bass',
  'bass-8vb': 'bass_8',
  'treble-8va': 'treble^8',
  percussion: 'percussion',
  'percussion-line': 'percussion',
};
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

/** Text as a LilyPond string: inside one only \ and " are special. */
export function lilypondString(text: string): string {
  return `"${text.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

/** A name LilyPond accepts for a part: letters only, so `part12` is `partOneTwo`. */
export function partIdentifier(index: number): string {
  return `part${String(index + 1).replace(/\d/g, (digit) => DIGIT_WORDS[Number(digit)] ?? '')}`;
}

// The clef is set on the staff, not in the part's music, so the tablature staff can show the same
// music under its own tab clef.
function staffLine(part: ScorePart, index: number): string {
  const staff = isDrumPart(part) ? 'DrumStaff' : 'Staff';
  const name = part.name === '' ? [] : [`instrumentName = ${lilypondString(part.name)}`];
  const settings = [...name, ...(isDrumPart(part) ? drumStaffSettings(part) : [])];
  const withBlock = settings.length === 0 ? '' : `\\with { ${settings.join(' ')} } `;
  const music = isDrumPart(part)
    ? `\\${partIdentifier(index)}`
    : `{ \\clef "${CLEF_NAMES[part.clef]}" \\${partIdentifier(index)} }`;
  return `    \\new ${staff} ${withBlock}${music}`;
}

// One tablature staff under the others, with a voice for each pitch part. A tablature staff can't
// read drum parts, so they are left out.
function tablatureStaff(parts: readonly ScorePart[]): string[] {
  const voices = parts.flatMap((part, index) => {
    if (isDrumPart(part)) return [];
    const identifier = partIdentifier(index);
    return [`      \\context TabVoice = "${identifier}" \\${identifier}`];
  });
  if (voices.length === 0) return [];
  return ['    \\new TabStaff = "guitar tab" <<', '      \\clef moderntab', ...voices, '    >>'];
}

/** The `\score` block: a staff for each part, then a guitar tablature staff and `\midi` when the options ask for them. */
export function scoreBlock(parts: readonly ScorePart[], options: LilypondOptions): string {
  const lines = [
    '\\score {',
    '  <<',
    ...parts.map(staffLine),
    ...(options.includesTablature ? tablatureStaff(parts) : []),
    '  >>',
    '  \\layout { }',
    ...(options.includesMidi ? ['  \\midi { }'] : []),
    '}',
  ];
  return lines.join('\n');
}
