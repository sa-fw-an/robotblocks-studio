import { addFractions, compareFractions, makeFraction } from '@rbs/plugin-api';
import type { BlockId, Fraction, SentMessage } from '@rbs/plugin-api';
import type { HeardChange, ScoreMeter, ScoreService } from '../score/services';
import { barAt, barLengthOf, changeMeter, FIRST_BAR_COUNT, startBars } from './bars';
import type { BarCount } from './bars';
import {
  readKeyChanged,
  readLoopEnded,
  readMeterChanged,
  readNotePlayed,
  readPassStarted,
  readTempoChanged,
  readThreadName,
  readThreadStack,
  readTurtleMoved,
} from './read-messages';
import type { NotePlayed, TurtleMoved } from './read-messages';

/** One note a thread played, with the bar it starts in, counted from 1, and the key, meter or tempo its thread set since its note before. */
export type LiveNote = NotePlayed & { bar: number; change?: HeardChange };

/** A pass of a loop block that began: the loop, which pass it is (from 1), and how many notes and moves the thread had played before it, so the notes after it are known. */
export type LivePass = { loop: BlockId; pass: number; notesBefore: number; movesBefore: number };

/** A loop block that finished, and how many passes, notes and moves the thread had heard by then, so its last pass's notes are known. */
export type LiveLoopEnd = {
  loop: BlockId;
  passesBefore: number;
  notesBefore: number;
  movesBefore: number;
};

// A thread not heard starting is taken to be in 4/4.
const FIRST_METER: ScoreMeter = { beatsPerBar: 4, beatValue: makeFraction(1, 4) };

/** Everything one thread (one turtle) played and moved since Play, in the order it happened. */
export type LiveThread = {
  // Counted from 1, in the order the threads started.
  id: number;
  // The name of its Start block; empty when it has none.
  name: string;
  // The top block of its stack, where a note added after no other note goes; empty when not known.
  stack: string;
  notes: LiveNote[];
  moves: TurtleMoved[];
  passes: LivePass[];
  loopEnds: LiveLoopEnd[];
  // The length of the short bar before bar 1, in whole notes, from its stack's `music.pickup`.
  pickup?: Fraction;
  // The rest its waits in seconds put before a note, from the score service.
  countWaits?: ReturnType<ScoreService['countWaits']>;
  bars: BarCount;
  // The meter last set, so setting the same one again starts no new bar.
  meter: ScoreMeter;
  // A meter set since the last note: it starts counting at the next note.
  nextBarLength?: Fraction;
  // A key, meter or tempo set since the last note: sheet music writes it at the next note.
  nextChange?: HeardChange;
};

/** What the Live score draws: each thread since the last Play, in the order they started, how many have started, whether that run is over, and the blocks changed from the score since. */
export type LiveScore = {
  threads: LiveThread[];
  startedCount: number;
  isRunOver: boolean;
  // Their notes show dashed until the next Play plays them for real.
  changedBlocks: Set<BlockId>;
};

/** A new, empty score. */
export function makeScore(): LiveScore {
  return { threads: [], startedCount: 0, isRunOver: true, changedBlocks: new Set() };
}

// The engine starts a run's first threads just before it sends `run.started`, so the
// score empties at whichever comes first after the last run ended.
function startRunIfOver(score: LiveScore): void {
  if (!score.isRunOver) return;
  score.threads = [];
  score.startedCount = 0;
  score.isRunOver = false;
  score.changedBlocks = new Set();
}

function makeThread(id: number, name: string): LiveThread {
  return {
    id,
    name,
    stack: '',
    notes: [],
    moves: [],
    passes: [],
    loopEnds: [],
    bars: FIRST_BAR_COUNT,
    meter: FIRST_METER,
  };
}

// A message about a thread not heard starting yet still shows, under no name.
function threadOf(score: LiveScore, id: number): LiveThread {
  const thread = makeThread(id, '');
  const last = score.threads.at(-1);
  // Threads start in order, so a new one goes last with no search: a program can start thousands.
  if (last === undefined || last.id < id) {
    score.threads.push(thread);
    return thread;
  }
  const found = score.threads.findLast((each) => each.id === id);
  if (found !== undefined) return found;
  score.threads.push(thread);
  score.threads.sort((first, second) => first.id - second.id);
  return thread;
}

// Moved later by the waits in seconds before it, which sheet music writes as rests.
function placeNote(thread: LiveThread, note: NotePlayed): NotePlayed {
  const waited = thread.countWaits?.({
    start: note.wholeNotesPlayed,
    value: note.noteValue,
    at: note.start,
    seconds: note.length,
  });
  if (waited === undefined) return note;
  return { ...note, wholeNotesPlayed: addFractions(note.wholeNotesPlayed, waited) };
}

function hearNote(score: LiveScore, message: SentMessage): void {
  const heard = readNotePlayed(message.data);
  if (heard === undefined) return;
  const thread = threadOf(score, heard.thread);
  const played = placeNote(thread, heard);
  // A meter set before the first note is the one the thread starts in, not a change.
  if (thread.notes.length === 0) {
    thread.bars = startBars(thread.pickup, thread.nextBarLength ?? thread.bars.barLength);
  } else if (thread.nextBarLength !== undefined) {
    thread.bars = changeMeter(thread.bars, played.wholeNotesPlayed, thread.nextBarLength);
  }
  thread.nextBarLength = undefined;
  const bar = barAt(thread.bars, played.wholeNotesPlayed);
  const change = thread.nextChange;
  thread.nextChange = undefined;
  thread.notes.push(change === undefined ? { ...played, bar } : { ...played, bar, change });
}

// A later change of the same kind before the next note wins.
function addChange(score: LiveScore, thread: number, change: HeardChange): void {
  const found = threadOf(score, thread);
  found.nextChange = { ...found.nextChange, ...change };
}

function isSameMeter(first: ScoreMeter, second: ScoreMeter): boolean {
  return (
    first.beatsPerBar === second.beatsPerBar &&
    compareFractions(first.beatValue, second.beatValue) === 0
  );
}

function hearMeter(score: LiveScore, message: SentMessage): void {
  const changed = readMeterChanged(message.data);
  if (changed === undefined) return;
  const thread = threadOf(score, changed.thread);
  if (!isSameMeter(changed.meter, thread.meter)) thread.nextBarLength = barLengthOf(changed.meter);
  thread.meter = changed.meter;
  addChange(score, changed.thread, { meter: changed.meter });
}

function hearKey(score: LiveScore, message: SentMessage): void {
  const changed = readKeyChanged(message.data);
  if (changed !== undefined) addChange(score, changed.thread, { key: changed.key });
}

function hearTempo(score: LiveScore, message: SentMessage): void {
  const changed = readTempoChanged(message.data);
  if (changed !== undefined) addChange(score, changed.thread, { tempo: changed.tempo });
}

function hearMove(score: LiveScore, message: SentMessage): void {
  const moved = readTurtleMoved(message);
  if (moved !== undefined) threadOf(score, moved.thread).moves.push(moved);
}

function hearPass(score: LiveScore, message: SentMessage): void {
  const started = readPassStarted(message.data);
  if (started === undefined) return;
  const thread = threadOf(score, started.thread);
  const { loop, pass } = started;
  thread.passes.push({
    loop,
    pass,
    notesBefore: thread.notes.length,
    movesBefore: thread.moves.length,
  });
}

function hearLoopEnd(score: LiveScore, message: SentMessage): void {
  const ended = readLoopEnded(message.data);
  if (ended === undefined) return;
  const thread = threadOf(score, ended.thread);
  thread.loopEnds.push({
    loop: ended.loop,
    passesBefore: thread.passes.length,
    notesBefore: thread.notes.length,
    movesBefore: thread.moves.length,
  });
}

// Thread ids count up from 1 in the order threads start, one `run.threadStarted` each.
function hearThreadStart(score: LiveScore, message: SentMessage): void {
  startRunIfOver(score);
  score.startedCount += 1;
  const thread = threadOf(score, score.startedCount);
  thread.name = readThreadName(message.data);
  thread.stack = readThreadStack(message.data);
}

// Stop leaves the score on screen until the next Play.
function hearRunEnd(score: LiveScore): void {
  score.isRunOver = true;
}

const HEARERS: Record<string, (score: LiveScore, message: SentMessage) => void> = {
  'run.started': startRunIfOver,
  'run.threadStarted': hearThreadStart,
  'run.finished': hearRunEnd,
  'run.stopped': hearRunEnd,
  // A loop begins again, so its score does too.
  'run.passEnded': hearRunEnd,
  'music.notePlayed': hearNote,
  'music.meterChanged': hearMeter,
  'music.keyChanged': hearKey,
  'music.tempoChanged': hearTempo,
  'turtle.moved': hearMove,
  'logic.passStarted': hearPass,
  'logic.loopEnded': hearLoopEnd,
};

/** The messages the Live score listens to. */
export const HEARD_MESSAGES = Object.keys(HEARERS);

/** Adds what one message says to the score. A new run empties it. */
export function hearMessage(score: LiveScore, message: SentMessage): void {
  HEARERS[message.name]?.(score, message);
}

/** How many times a block played or moved in this run: as a note, a pitch, a drum or a move. */
export function countPlays(score: LiveScore, block: BlockId): number {
  let count = 0;
  for (const thread of score.threads) {
    for (const note of thread.notes) {
      const blocks = [note.block, ...note.pitches.map((pitch) => pitch.block)];
      if ([...blocks, ...note.drums.map((drum) => drum.block)].includes(block)) count += 1;
    }
    count += thread.moves.filter((move) => move.block === block).length;
  }
  return count;
}
