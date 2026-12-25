import type { ScoreLyric, SungNote } from '../score/services';

/** Which verse to show: a number from 1, or `turns`, where each time a part of the song comes again its next verse is sung. */
export type VerseChoice = number | 'turns';

// A part counts as coming again when this many notes in a row have the words of a part before. Fewer come again by chance.
const NOTES_TO_KNOW = 4;

function lineKey(note: SungNote): string {
  return JSON.stringify(note.lyrics.map(({ verse, text }) => [verse, text]));
}

function runKey(keys: readonly string[], from: number): string | undefined {
  const run = keys.slice(from, from + NOTES_TO_KNOW);
  return run.length < NOTES_TO_KNOW ? undefined : run.join(' ');
}

/** How many times each note with several verses has come by then: 1 the first time. A note comes again when its block
 * plays again, or, as in a song from a file, where repeats are written out, when notes with the same words follow. */
export function countTurns(notes: readonly SungNote[]): number[] {
  const keys = notes.map(lineKey);
  const turns: number[] = [];
  const lastOfBlock = new Map<string, number>();
  const lastOfRun = new Map<string, number>();
  let before: number | undefined;
  notes.forEach((note, index) => {
    const run = runKey(keys, index);
    const isGoingOn = before !== undefined && keys[before + 1] === keys[index];
    const nextInPart = isGoingOn && before !== undefined ? before + 1 : undefined;
    before =
      lastOfBlock.get(note.block) ??
      nextInPart ??
      (run === undefined ? undefined : lastOfRun.get(run));
    turns.push(before === undefined ? 1 : (turns[before] ?? 0) + 1);
    lastOfBlock.set(note.block, index);
    if (run !== undefined) lastOfRun.set(run, index);
  });
  return turns;
}

// A note with one verse among notes with more has no words in the others: they sing on over it. Two or more side by side are a chorus.
function isInEveryVerse(notes: readonly SungNote[], index: number): boolean {
  const beside = [notes[index - 1], notes[index + 1]].filter((note) => note !== undefined);
  return beside.length === 0 || beside.some((note) => note.verseCount === 1);
}

/** The most verses any of the notes has. */
export function countVerses(notes: readonly SungNote[]): number {
  return notes.reduce((most, note) => Math.max(most, note.verseCount), 1);
}

/** The syllable each note is sung on, or none, with the verses taking turns or with one verse all the way. */
export function chooseVerses(
  notes: readonly SungNote[],
  choice: VerseChoice,
): Map<SungNote, ScoreLyric> {
  const sung = notes.filter((note) => note.verseCount > 0);
  const verseCount = countVerses(notes);
  const withVerses = sung.filter((note) => note.verseCount > 1);
  const turns = new Map(countTurns(withVerses).map((turn, index) => [withVerses[index], turn]));
  const chosen = new Map<SungNote, ScoreLyric>();
  let verse = 1;
  sung.forEach((note, index) => {
    const turn = turns.get(note);
    if (choice !== 'turns') verse = choice;
    else if (turn !== undefined) verse = ((turn - 1) % verseCount) + 1;
    const wanted = note.verseCount === 1 && isInEveryVerse(sung, index) ? 1 : verse;
    const lyric = note.lyrics.find((each) => each.verse === wanted);
    if (lyric !== undefined) chosen.set(note, lyric);
  });
  return chosen;
}
