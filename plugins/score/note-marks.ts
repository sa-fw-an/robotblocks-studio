import type { PlayedNote } from './played-notes';
import type { HairpinKind, NoteMarks } from './services';

// Eight dynamics marks, each for an eighth of the volume range,
// so music's starting volume of 50 is mf.
const DYNAMIC_MARKS = ['ppp', 'pp', 'p', 'mp', 'mf', 'f', 'ff', 'fff'];
const LOUDEST = 100;
const STARTING_VOLUME = 50;

function dynamicOf(volume: number): string {
  const index = Math.floor((volume * DYNAMIC_MARKS.length) / LOUDEST);
  return DYNAMIC_MARKS[Math.min(index, DYNAMIC_MARKS.length - 1)] ?? 'mf';
}

function isSlurred(note: PlayedNote | undefined): boolean {
  return note?.articulation === 'slur';
}

// A slur or hairpin needs two notes or more, so one note on its own gets neither.
function slurMark(
  before: PlayedNote | undefined,
  note: PlayedNote,
  after: PlayedNote | undefined,
): NoteMarks {
  if (!isSlurred(note) || isSlurred(before) === isSlurred(after)) return {};
  return isSlurred(after) ? { slur: 'start' } : { slur: 'end' };
}

function hairpinMarks(
  before: PlayedNote | undefined,
  note: PlayedNote,
  after: PlayedNote | undefined,
): NoteMarks {
  const hairpin: HairpinKind | undefined = note.hairpin;
  if (hairpin === undefined) return {};
  const isFirst = before?.hairpin !== hairpin;
  const isLast = after?.hairpin !== hairpin;
  if (isFirst === isLast) return {};
  return isFirst ? { hairpinStart: hairpin } : { hairpinEnd: hairpin };
}

// Inside a hairpin or an accent, the volume changes are the mark, so no dynamic is written for them.
function isMarkedByVolume(note: PlayedNote): boolean {
  return note.volume !== undefined && !note.isAccented && note.hairpin === undefined;
}

function marksOfPitched(notes: readonly PlayedNote[]): (NoteMarks | undefined)[] {
  let shownDynamic = dynamicOf(STARTING_VOLUME);
  return notes.map((note, index) => {
    const [before, after] = [notes[index - 1], notes[index + 1]];
    const marks: NoteMarks = {
      ...slurMark(before, note, after),
      ...hairpinMarks(before, note, after),
    };
    if (note.articulation === 'staccato') marks.isStaccato = true;
    if (note.isAccented) marks.isAccented = true;
    const dynamic = isMarkedByVolume(note)
      ? dynamicOf(note.volume ?? STARTING_VOLUME)
      : shownDynamic;
    if (dynamic !== shownDynamic) marks.dynamic = dynamic;
    shownDynamic = dynamic;
    return Object.keys(marks).length === 0 ? undefined : marks;
  });
}

/** The markings of each note of a part, in order: staccato and accent as played, slurs and hairpins from first to last note, and a dynamic where the volume moves to another mark.
 * A note with no pitch is a rest on the pitch staff: it gets none, and a slur or hairpin runs over it. */
export function marksOf(notes: readonly PlayedNote[]): (NoteMarks | undefined)[] {
  const pitchedMarks = marksOfPitched(notes.filter((note) => note.pitches.length > 0));
  let pitchedCount = 0;
  return notes.map((note) => {
    if (note.pitches.length === 0) return undefined;
    pitchedCount += 1;
    return pitchedMarks[pitchedCount - 1];
  });
}
