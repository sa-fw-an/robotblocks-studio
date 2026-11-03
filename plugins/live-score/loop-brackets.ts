import type { BlockId } from '@rbs/plugin-api';
import type { LiveLoopEnd, LivePass, LiveThread } from './live-score';
import { timeX } from './timeline';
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

/** A note or a move that played: its place in the thread's notes or moves, and where it is drawn. */
type Played = { kind: 'note' | 'move'; index: number; left: number; right: number };

/** One run of a loop block: its passes in a row, from pass 1, and its end once the loop finished. */
type LoopRun = { loop: BlockId; passes: LivePass[]; end?: LiveLoopEnd };

/** A loop run that played notes or moves, with those notes and moves. */
type FoundRun = { run: LoopRun; inRun: Played[] };

/** Where the thread was when a pass began or a loop ended: how many notes and moves it had played. */
type Mark = { notesBefore: number; movesBefore: number };

// Notes sit at their run time; moves where the turtle clef draws them, grace moves apart.
function playedIn(thread: LiveThread): Played[] {
  const notes = thread.notes.map((note, index) => ({
    kind: 'note' as const,
    index,
    left: timeX(note.start),
    right: timeX(note.start + note.length),
  }));
  const moves = planTurtleClef(thread.moves).map(({ x }, index) => ({
    kind: 'move' as const,
    index,
    left: x,
    right: x,
  }));
  return [...notes, ...moves];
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

function isAfter(played: Played, mark: Mark): boolean {
  return played.index >= (played.kind === 'note' ? mark.notesBefore : mark.movesBefore);
}

// A thread plays one thing after another, so everything from a run's first pass to its end played
// inside the loop, notes from an action called there too. A run not ended yet is still playing.
function findInRun(played: readonly Played[], run: LoopRun): Played[] {
  const [first] = run.passes;
  const { end } = run;
  if (first === undefined) return [];
  return played.filter(
    (item) => isAfter(item, first) && (end === undefined || !isAfter(item, end)),
  );
}

// A divider goes before the first note or move of each pass after the first.
function dividersOf({ run, inRun }: FoundRun): number[] {
  return run.passes.slice(1).flatMap((pass, index) => {
    const after = run.passes[index + 2];
    const inPass = inRun.filter(
      (item) => isAfter(item, pass) && (after === undefined || !isAfter(item, after)),
    );
    return inPass.length === 0 ? [] : [Math.min(...inPass.map((item) => item.left))];
  });
}

// Nested loops stack: a bracket sits one level above each bracket inside it. An inner run starts
// after its outer one, so the levels are worked out from the last run back.
function levelsOf(found: readonly FoundRun[]): number[] {
  const levels = found.map(() => 0);
  for (let outer = found.length - 1; outer >= 0; outer--) {
    const outerPlayed = new Set(found[outer]?.inRun);
    for (let inner = outer + 1; inner < found.length; inner++) {
      const isNested = found[inner]?.inRun.every((item) => outerPlayed.has(item)) ?? false;
      if (isNested) levels[outer] = Math.max(levels[outer] ?? 0, (levels[inner] ?? 0) + 1);
    }
  }
  return levels;
}

/** The loop brackets of one thread: one per run of a loop block that sent passes, over the notes and moves played from its first pass to its end, nested loops stacked (11 §6.4). */
export function findLoopBrackets(thread: LiveThread): LoopBracket[] {
  const played = playedIn(thread);
  const found = findRuns(thread).flatMap((run) => {
    const inRun = findInRun(played, run);
    return inRun.length === 0 ? [] : [{ run, inRun }];
  });
  const levels = levelsOf(found);
  return found.map((each, index) => ({
    loop: each.run.loop,
    left: Math.min(...each.inRun.map((item) => item.left)),
    right: Math.max(...each.inRun.map((item) => item.right)),
    passes: each.run.passes.length,
    dividers: dividersOf(each),
    level: levels[index] ?? 0,
  }));
}
