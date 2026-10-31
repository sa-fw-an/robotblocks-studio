import type { DrumHead, ScoreDrum, ScorePart, WrittenNote } from '../score/services';

// LilyPond's note head style for each of the drum key's heads.
const HEAD_STYLES: Record<DrumHead, string> = {
  normal: 'default',
  x: 'cross',
  diamond: 'diamond',
  triangle: 'triangle',
};
const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const LETTERS_PER_OCTAVE = 7;
// A drum staff counts places from its middle line, B4: the snare's C5 is 1, the bass drum's F4 is -3.
const MIDDLE_LINE = 4 * LETTERS_PER_OCTAVE + LETTERS.indexOf('B');

/** True for a drum kit part and a percussion line, which LilyPond writes in `\drummode`. */
export function isDrumPart(part: ScorePart): boolean {
  return part.clef === 'percussion' || part.clef === 'percussion-line';
}

function staffPosition(drum: ScoreDrum): number {
  return drum.octave * LETTERS_PER_OCTAVE + LETTERS.indexOf(drum.step) - MIDDLE_LINE;
}

function partDrums(part: ScorePart): ScoreDrum[] {
  const drums = part.measures.flatMap((measure) => measure.notes.flatMap((note) => note.drums));
  const byName = new Map(drums.map((drum) => [drum.lilypondName, drum]));
  return [...byName.values()];
}

// LilyPond's own table places some drums elsewhere, so each part brings its own (LilyPond's
// "Custom percussion staves"): each drum's head and place, as the score's drum key gives them.
function styleTable(part: ScorePart): string {
  const entries = partDrums(part).map((drum) => {
    const position = String(staffPosition(drum));
    return `(${drum.lilypondName} ${HEAD_STYLES[drum.head]} #f ${position})`;
  });
  return `drumStyleTable = #(alist->hash-table '(${entries.join(' ')}))`;
}

/** What a drum staff's `\with { }` holds: its drum key, and one line for a percussion line. */
export function drumStaffSettings(part: ScorePart): string[] {
  const lines = part.clef === 'percussion-line' ? ['\\override StaffSymbol.line-count = #1'] : [];
  return [styleTable(part), ...lines];
}

/** The names of a percussion-line note's sounds, joined, like "gong"; empty for a rest. */
export function lineNames(note: WrittenNote): string {
  return note.drums.map((drum) => drum.name).join(' + ');
}
