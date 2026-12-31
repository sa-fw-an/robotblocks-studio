import type { ScorePart } from '../score/services';
import { haveSameBars } from './lilypond-bars';
import { drumStaffSettings, isDrumPart } from './lilypond-drums';
import { lyricStaffs, sungMusic, verseCount } from './lilypond-lyrics';
import { lilypondString, partIdentifier } from './lilypond-names';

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

// LilyPond's clef names; an octave clef keeps the notes at their sounding pitch. Drum staffs write no clef.
const CLEF_NAMES: Record<ScorePart['clef'], string> = {
  treble: 'treble',
  bass: 'bass',
  'bass-8vb': 'bass_8',
  'treble-8va': 'treble^8',
  percussion: 'percussion',
  'percussion-line': 'percussion',
};

// The clef is set on the staff, not in the part's music, so the tablature staff can show the same
// music under its own tab clef.
function staffLines(part: ScorePart, index: number): string[] {
  const staff = isDrumPart(part) ? 'DrumStaff' : 'Staff';
  const name = part.name === '' ? [] : [`instrumentName = ${lilypondString(part.name)}`];
  const settings = [...name, ...(isDrumPart(part) ? drumStaffSettings(part) : [])];
  const withBlock = settings.length === 0 ? '' : `\\with { ${settings.join(' ')} } `;
  const partMusic = `\\${partIdentifier(index)}`;
  const pitched = verseCount(part) === 0 ? partMusic : sungMusic(index);
  const music = isDrumPart(part) ? partMusic : `{ \\clef "${CLEF_NAMES[part.clef]}" ${pitched} }`;
  return [`    \\new ${staff} ${withBlock}${music}`, ...lyricStaffs(part, index)];
}

// A tablature staff with a voice for each of these parts.
function tablatureStaff(indexes: readonly number[]): string[] {
  const voices = indexes.map((index) => {
    const identifier = partIdentifier(index);
    return `      \\context TabVoice = "${identifier}" \\${identifier}`;
  });
  return ['    \\new TabStaff = "guitar tab" <<', '      \\clef moderntab', ...voices, '    >>'];
}

// One tablature staff under the others for all the pitch parts, or one for each when their bars
// differ, since a staff has one meter. A tablature staff can't read drum parts, so they are left out.
function tablatureStaffs(parts: readonly ScorePart[]): string[] {
  const indexes = parts.flatMap((part, index) => (isDrumPart(part) ? [] : [index]));
  if (indexes.length === 0) return [];
  if (haveSameBars(parts.filter((part) => !isDrumPart(part)))) return tablatureStaff(indexes);
  return indexes.flatMap((index) => tablatureStaff([index]));
}

/** The `\score` block: a staff for each part, then guitar tablature and `\midi` when the options ask for them. */
export function scoreBlock(parts: readonly ScorePart[], options: LilypondOptions): string {
  // LilyPond has one set of bar lines for the whole score, unless told that each staff has its own.
  const timing = haveSameBars(parts) ? '' : '\\enablePolymeter ';
  const lines = [
    '\\score {',
    '  <<',
    ...parts.flatMap(staffLines),
    ...(options.includesTablature ? tablatureStaffs(parts) : []),
    '  >>',
    `  \\layout { ${timing}}`,
    ...(options.includesMidi ? [`  \\midi { ${timing}}`] : []),
    '}',
  ];
  return lines.join('\n');
}
