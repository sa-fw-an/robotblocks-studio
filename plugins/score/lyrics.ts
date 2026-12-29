import type { Project, ProjectBlock } from '@rbs/plugin-api';
import type { PlayedNote } from './played-notes';
import type { ScoreLyric } from './services';

/** The lyrics of the note these blocks are in or are: one line for each verse, or none. */
export type LyricsOf = (blocks: readonly string[]) => string[];

const PRINT_BLOCK = 'logic.print';
const NOTE_BLOCKS = ['music.note', 'music.note-seconds'];
// Phrase Maker prints "..." in a note that has no words.
const NO_WORDS = /^\.*$/;
// A syllable whose word goes on in the next note ends with this.
const WORD_GOES_ON = '-';

// Only words typed in the block are lyrics. A block plugged in shows a value while the program runs.
function typedWords(block: ProjectBlock): string | undefined {
  const value = block.slots?.value;
  return typeof value === 'string' || typeof value === 'number' ? String(value).trim() : undefined;
}

type TypedLines = { noteOf: Map<string, string>; linesOf: Map<string, string[]> };

// The note each block is in or is, and the words typed in each note's own print blocks.
function readTypedLines(project: Project): TypedLines {
  const noteOf = new Map<string, string>();
  const linesOf = new Map<string, string[]>();
  const readBlock = (id: string, block: ProjectBlock, outerNote: string | undefined): void => {
    const note = NOTE_BLOCKS.includes(block.name) ? id : outerNote;
    if (note !== undefined) {
      noteOf.set(id, note);
      const words = block.name === PRINT_BLOCK ? typedWords(block) : undefined;
      if (words !== undefined) linesOf.set(note, [...(linesOf.get(note) ?? []), words]);
    }
    for (const first of Object.values(block.inside ?? {})) visit(first, note);
  };
  // A loop down the stack: a call for each of thousands of notes would be too deep.
  const visit = (first: string, outerNote: string | undefined): void => {
    let id: string | undefined = first;
    while (id !== undefined) {
      const block: ProjectBlock | undefined = project.blocks[id];
      if (block === undefined) return;
      readBlock(id, block, outerNote);
      id = block.next;
    }
  };
  for (const stack of project.stacks) visit(stack.top, undefined);
  return { noteOf, linesOf };
}

function hasWords(verses: readonly string[]): boolean {
  return verses.some((line) => !NO_WORDS.test(line));
}

/** Finds the lyrics of every note block: the words typed in the print blocks inside it, one verse for each print block.
 * A note inside a note has lyrics of its own. */
export function findLyrics(project: Project): LyricsOf {
  const { noteOf, linesOf } = readTypedLines(project);
  // A note a tie joined from several is sung on the words of the first one with any.
  return (blocks) => {
    const lines = blocks.map((block) => linesOf.get(noteOf.get(block) ?? '') ?? []);
    return lines.find(hasWords) ?? [];
  };
}

/** Whether any note block of the project has words. */
export function hasLyrics(project: Project): boolean {
  return [...readTypedLines(project).linesOf.values()].some(hasWords);
}

function syllableOf(isContinued: boolean, isGoingOn: boolean): ScoreLyric['syllable'] {
  if (isContinued) return isGoingOn ? 'middle' : 'end';
  return isGoingOn ? 'begin' : 'single';
}

/** Turns the lines of one note after another into its syllables, remembering which verses' words go on. */
export function makeSyllableReader(): (lines: readonly string[]) => ScoreLyric[] {
  // The verses whose last syllable's word goes on.
  const openVerses = new Set<number>();
  return (lines) =>
    lines.flatMap((line, index) => {
      if (NO_WORDS.test(line)) return [];
      const verse = index + 1;
      const isGoingOn = line.length > 1 && line.endsWith(WORD_GOES_ON);
      const syllable = syllableOf(openVerses.has(verse), isGoingOn);
      if (isGoingOn) openVerses.add(verse);
      else openVerses.delete(verse);
      return [{ verse, text: isGoingOn ? line.slice(0, -1) : line, syllable }];
    });
}

/** The written lyrics of each note of a part, in order: each verse's syllable, and whether it begins, goes on with or
 * ends a word. A note with no pitch is a rest on the pitch staff, so it is sung on no words. */
export function lyricsOf(notes: readonly PlayedNote[]): ScoreLyric[][] {
  const readSyllables = makeSyllableReader();
  return notes.map((note) => (note.pitches.length === 0 ? [] : readSyllables(note.lyrics ?? [])));
}
