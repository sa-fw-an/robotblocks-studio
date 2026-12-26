import type { SungNote } from '../score/services';
import { followNotes } from './follow-notes';
import { splitLines } from './song-lines';
import type { SongLine } from './song-lines';
import { joinWords } from './song-words';
import type { SungRun, SungThread } from './sung-run';
import { chooseVerses, countVerses } from './verse-turns';
import type { VerseChoice } from './verse-turns';

/** One thread that sings: its lines, and how far the live run has come in them. */
export type Voice = FollowedThread & { lines: readonly SongLine[] };

// `isSurprise`: the run played something else than was read ahead, so the words to come are not known.
type FollowedThread = SungThread & { isSurprise: boolean };

// A voice that starts this close to another with the same words sings with it, so its words show once.
const TOGETHER_SECONDS = 0.1;
// A thread read ahead that hasn't started by now plays only in another run, like the one after a click on one stack.
const LATE_START_SECONDS = 1;

type MadeLines = { choice: VerseChoice; lines: SongLine[] };
// Making the lines of a long song takes a moment, so they are kept with the notes they came from.
const madeLines = new WeakMap<readonly SungNote[], MadeLines>();

function linesOf(notes: readonly SungNote[], choice: VerseChoice): SongLine[] {
  const made = madeLines.get(notes);
  if (made?.choice === choice) return made.lines;
  const lines = splitLines(joinWords(notes, chooseVerses(notes, choice)));
  madeLines.set(notes, { choice, lines });
  return lines;
}

function followThread(thread: SungThread, ahead: readonly SungThread[]): FollowedThread {
  const known = ahead.find(({ key }) => key === thread.key);
  const notes = followNotes(thread.notes, known?.notes ?? []);
  return { ...thread, notes, isSurprise: thread.notes.length > 0 && notes === thread.notes };
}

// The threads of the run, each with the notes known ahead, then the ones still to start.
function joinThreads(run: SungRun, ahead: readonly SungThread[], now: number): FollowedThread[] {
  const keys = new Set(run.threads.map(({ key }) => key));
  const coming = ahead.filter(({ key, notes }) => {
    const isLate = !run.isOver && (notes[0]?.at ?? 0) + LATE_START_SECONDS < now;
    return !keys.has(key) && !isLate;
  });
  return [
    ...run.threads.map((thread) => followThread(thread, ahead)),
    ...coming.map((thread) => ({ ...thread, isSurprise: false })),
  ];
}

function isSungTogether(first: Voice, second: Voice): boolean {
  return (
    first.lines.length === second.lines.length &&
    first.lines.every((line, index) => {
      const other = second.lines[index];
      return other?.text === line.text && Math.abs(other.at - line.at) < TOGETHER_SECONDS;
    })
  );
}

/** Every thread with words, once when several sing the same words together. */
export function findVoices(
  run: SungRun,
  ahead: readonly SungThread[],
  now: number,
  choice: VerseChoice,
): Voice[] {
  const voices: Voice[] = [];
  for (const thread of joinThreads(run, ahead, now)) {
    const lines = linesOf(thread.notes, choice);
    const voice = { ...thread, lines };
    if (lines.length === 0 || voices.some((other) => isSungTogether(other, voice))) continue;
    voices.push(voice);
  }
  return voices;
}

/** The most verses any thread has. */
export function countSongVerses(run: SungRun, ahead: readonly SungThread[]): number {
  return [...ahead, ...run.threads].reduce(
    (most, thread) => Math.max(most, countVerses(thread.notes)),
    1,
  );
}

// More voices at once than this would be too small to read.
const MOST_VOICES = 3;
// A voice whose words are over stays this long.
const VOICE_REST_SECONDS = 2;

// How soon a voice sings, or sings again. 0 while it does.
function secondsToWords(voice: Voice, now: number): number {
  const line = voice.lines.find(({ end }) => end >= now);
  return line === undefined ? Infinity : Math.max(0, line.at - now);
}

/** The voices of the chosen stack, or of every one with `''`: those that still have words to sing, and of many, the ones that sing first. */
export function voicesToShow(voices: readonly Voice[], stack: string, now: number): Voice[] {
  const chosen = voices.filter((voice) => stack === '' || voice.stack === stack);
  const going = chosen.filter(({ lines }) => (lines.at(-1)?.end ?? 0) + VOICE_REST_SECONDS >= now);
  const usable = going.length > 0 ? going : chosen;
  const soonest = usable.toSorted(
    (first, second) => secondsToWords(first, now) - secondsToWords(second, now),
  );
  const kept = new Set(soonest.slice(0, MOST_VOICES));
  return usable.filter((voice) => kept.has(voice));
}
