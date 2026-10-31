import type { Fraction, SentMessage } from '@rbs/plugin-api';
import { barAt, changeMeter, FIRST_BAR_COUNT } from './bars';
import type { BarCount } from './bars';
import { readMeterChanged, readNotePlayed, readThreadName, readTurtleMoved } from './read-messages';
import type { NotePlayed, TurtleMoved } from './read-messages';

/** One note a thread played, with the bar it starts in, counted from 1. */
export type LiveNote = NotePlayed & { bar: number };

/** Everything one thread (one turtle) played and moved since Play, in the order it happened. */
export type LiveThread = {
  // Counted from 1, in the order the threads started (06 §5).
  id: number;
  // The name of its Start block; empty when it has none.
  name: string;
  notes: LiveNote[];
  moves: TurtleMoved[];
  bars: BarCount;
  // A meter set since the last note: it starts counting at the next note.
  nextBarLength?: Fraction;
};

/** What the Live score draws: each thread since the last Play, in the order they started, and how many have started. */
export type LiveScore = { threads: LiveThread[]; startedCount: number };

/** A new, empty score. */
export function makeScore(): LiveScore {
  return { threads: [], startedCount: 0 };
}

function makeThread(id: number, name: string): LiveThread {
  return { id, name, notes: [], moves: [], bars: FIRST_BAR_COUNT };
}

// A message about a thread not heard starting yet still shows, under no name.
function threadOf(score: LiveScore, id: number): LiveThread {
  const found = score.threads.find((thread) => thread.id === id);
  if (found !== undefined) return found;
  const thread = makeThread(id, '');
  score.threads.push(thread);
  score.threads.sort((first, second) => first.id - second.id);
  return thread;
}

function hearNote(score: LiveScore, message: SentMessage): void {
  const played = readNotePlayed(message.data);
  if (played === undefined) return;
  const thread = threadOf(score, played.thread);
  if (thread.nextBarLength !== undefined) {
    thread.bars = changeMeter(thread.bars, played.wholeNotesPlayed, thread.nextBarLength);
    thread.nextBarLength = undefined;
  }
  thread.notes.push({ ...played, bar: barAt(thread.bars, played.wholeNotesPlayed) });
}

function hearMeter(score: LiveScore, message: SentMessage): void {
  const meter = readMeterChanged(message.data);
  if (meter !== undefined) threadOf(score, meter.thread).nextBarLength = meter.barLength;
}

function hearMove(score: LiveScore, message: SentMessage): void {
  const moved = readTurtleMoved(message);
  if (moved !== undefined) threadOf(score, moved.thread).moves.push(moved);
}

// Thread ids count up from 1 in the order threads start, one `run.threadStarted` each (06 §5).
function hearThreadStart(score: LiveScore, message: SentMessage): void {
  score.startedCount += 1;
  threadOf(score, score.startedCount).name = readThreadName(message.data);
}

function hearRunStart(score: LiveScore): void {
  score.threads = [];
  score.startedCount = 0;
}

const HEARERS: Record<string, (score: LiveScore, message: SentMessage) => void> = {
  'run.started': hearRunStart,
  'run.threadStarted': hearThreadStart,
  'music.notePlayed': hearNote,
  'music.meterChanged': hearMeter,
  'turtle.moved': hearMove,
};

/** The messages the Live score listens to (11 §6.4). */
export const HEARD_MESSAGES = Object.keys(HEARERS);

/** Adds what one message says to the score. `run.started` empties it for the new run. */
export function hearMessage(score: LiveScore, message: SentMessage): void {
  HEARERS[message.name]?.(score, message);
}
