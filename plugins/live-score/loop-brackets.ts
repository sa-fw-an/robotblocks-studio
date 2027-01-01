import type { BlockId } from '@rbs/plugin-api';
import type { LiveLoopEnd, LivePass, LiveThread } from './live-score';
import { timeX } from './timeline';
import type { Timeline } from './timeline';
import { planTurtleClef } from './turtle-clef-plan';

/** A loop bracket, in pixels along the timeline: its loop block, where its notes and moves begin and end, its passes, where each pass after the first begins, and how high it stacks (0 is lowest). */
export type LoopBracket = {
  loop: BlockId;
  left: number;
  right: number;
  passes: number;
  dividers: number[];
  level: number;
};

/** Where a note or a move is drawn. */
type Place = { left: number; right: number };

/** Everything a thread played, in the order it played. */
type Played = { notes: Place[]; moves: Place[] };

/** One run of a loop block: its passes in a row, from pass 1, and its end once the loop finished. */
type LoopRun = { loop: BlockId; passes: LivePass[]; end?: LiveLoopEnd };

/** Where the thread was when a pass began or a loop ended: how many notes and moves it had played. */
type Mark = { notesBefore: number; movesBefore: number };

/** A loop run, and where the thread was when it began and when it ended. */
type MarkedRun = { run: LoopRun; from: Mark; to: Mark };

// Notes sit at their run time; moves where the turtle clef draws them, grace moves apart.
function playedIn(thread: LiveThread, timeline: Timeline): Played {
  const notes = thread.notes.map((note) => ({
    left: timeX(timeline, note.start),
    right: timeX(timeline, note.start + note.length),
  }));
  const moves = planTurtleClef(thread.moves, timeline).map(({ x }) => ({ left: x, right: x }));
  return { notes, moves };
}

// An end closes the newest open run of its loop, since an action calling itself nests runs.
function closeRuns(runs: readonly LoopRun[], ends: readonly LiveLoopEnd[], passesBefore: number) {
  for (const end of ends.filter((each) => each.passesBefore === passesBefore)) {
    const run = runs.findLast((each) => each.loop === end.loop && each.end === undefined);
    if (run !== undefined) run.end = end;
  }
}

// A pass counting on from the last one of an open run of its loop carries that run on; pass 1 starts a new run.
function findRuns(thread: LiveThread): LoopRun[] {
  const runs: LoopRun[] = [];
  thread.passes.forEach((pass, index) => {
    closeRuns(runs, thread.loopEnds, index);
    const run = runs.findLast(
      (each) =>
        each.loop === pass.loop && each.end === undefined && each.passes.length === pass.pass - 1,
    );
    if (run === undefined) runs.push({ loop: pass.loop, passes: [pass] });
    else run.passes.push(pass);
  });
  closeRuns(runs, thread.loopEnds, thread.passes.length);
  return runs;
}

// A thread plays one thing after another, so everything from a run's first pass to its end played
// inside the loop, notes from an action called there too. A run not ended yet is still playing.
function markRun(run: LoopRun, thread: LiveThread): MarkedRun[] {
  const [from] = run.passes;
  const now = { notesBefore: thread.notes.length, movesBefore: thread.moves.length };
  return from === undefined ? [] : [{ run, from, to: run.end ?? now }];
}

function placesBetween(played: Played, from: Mark, to: Mark): Place[] {
  return [
    ...played.notes.slice(from.notesBefore, to.notesBefore),
    ...played.moves.slice(from.movesBefore, to.movesBefore),
  ];
}

// A long loop has more places than `Math.min(...)` can take at once.
function leftOf(places: readonly Place[]): number {
  return places.reduce((left, place) => Math.min(left, place.left), Infinity);
}

function rightOf(places: readonly Place[]): number {
  return places.reduce((right, place) => Math.max(right, place.right), -Infinity);
}

// A divider goes before the first note or move of each pass after the first.
function dividersOf(played: Played, { run, to }: MarkedRun): number[] {
  return run.passes.slice(1).flatMap((pass, index) => {
    const inPass = placesBetween(played, pass, run.passes[index + 2] ?? to);
    return inPass.length === 0 ? [] : [leftOf(inPass)];
  });
}

function isInside(inner: MarkedRun, outer: MarkedRun): boolean {
  return (
    inner.from.notesBefore >= outer.from.notesBefore &&
    inner.from.movesBefore >= outer.from.movesBefore &&
    inner.to.notesBefore <= outer.to.notesBefore &&
    inner.to.movesBefore <= outer.to.movesBefore
  );
}

// Nested loops stack: a bracket sits one level above each bracket inside it. An inner run starts
// after its outer one, so the levels are worked out from the last run back.
function levelsOf(runs: readonly MarkedRun[]): number[] {
  const levels = runs.map(() => 0);
  for (const [outerIndex, outer] of [...runs.entries()].reverse()) {
    for (const [innerIndex, inner] of runs.entries()) {
      if (innerIndex <= outerIndex || !isInside(inner, outer)) continue;
      levels[outerIndex] = Math.max(levels[outerIndex] ?? 0, (levels[innerIndex] ?? 0) + 1);
    }
  }
  return levels;
}

/** The loop brackets of one thread: one per run of a loop block that sent passes, over the notes and moves played from its first pass to its end, nested loops stacked. */
export function findLoopBrackets(thread: LiveThread, timeline: Timeline): LoopBracket[] {
  const played = playedIn(thread, timeline);
  const runs = findRuns(thread)
    .flatMap((run) => markRun(run, thread))
    .filter(({ from, to }) => placesBetween(played, from, to).length > 0);
  const levels = levelsOf(runs);
  return runs.map((marked, index) => {
    const places = placesBetween(played, marked.from, marked.to);
    return {
      loop: marked.run.loop,
      left: leftOf(places),
      right: rightOf(places),
      passes: marked.run.passes.length,
      dividers: dividersOf(played, marked),
      level: levels[index] ?? 0,
    };
  });
}
