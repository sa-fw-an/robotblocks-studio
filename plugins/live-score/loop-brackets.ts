import type { BlockId, Project } from '@rbs/plugin-api';
import type { LivePass, LiveThread } from './live-score';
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

/** A note or a move that played: its place in the thread's notes or moves, where it is drawn, and the blocks whose mouth its block is in. */
type Played = {
  kind: 'note' | 'move';
  index: number;
  left: number;
  right: number;
  mouths: BlockId[];
};

/** One run of a loop block: its passes in a row, from pass 1. */
type LoopRun = { loop: BlockId; passes: LivePass[] };

/** A loop run that played notes or moves inside its loop, with those notes and moves. */
type FoundRun = { run: LoopRun; inRun: Played[] };

type Parents = Map<BlockId, { parent: BlockId; isInMouth: boolean }>;

// The project keeps only downward links (05 §3.1), so each block's parent is found from them.
function findParents(project: Project): Parents {
  const parents: Parents = new Map();
  for (const [id, block] of Object.entries(project.blocks)) {
    if (block.next !== undefined) parents.set(block.next, { parent: id, isInMouth: false });
    for (const child of Object.values(block.inside ?? {})) {
      parents.set(child, { parent: id, isInMouth: true });
    }
  }
  return parents;
}

// Walking up from a block through the project: the blocks whose mouth it is in, innermost first.
function mouthsAround(parents: Parents, block: BlockId): BlockId[] {
  const mouths: BlockId[] = [];
  for (let found = parents.get(block); found !== undefined; found = parents.get(found.parent)) {
    if (found.isInMouth) mouths.push(found.parent);
  }
  return mouths;
}

// Notes sit at their run time; moves where the turtle clef draws them, grace moves apart.
function playedIn(thread: LiveThread, parents: Parents): Played[] {
  const notes = thread.notes.map((note, index) => ({
    kind: 'note' as const,
    index,
    left: timeX(note.start),
    right: timeX(note.start + note.length),
    mouths: mouthsAround(parents, note.block),
  }));
  const moves = planTurtleClef(thread.moves).map(({ move, x }, index) => ({
    kind: 'move' as const,
    index,
    left: x,
    right: x,
    mouths: mouthsAround(parents, move.block),
  }));
  return [...notes, ...moves];
}

// A pass counting on from the last one of a run of its loop carries that run on; pass 1 starts a new run.
function findRuns(passes: readonly LivePass[]): LoopRun[] {
  const runs: LoopRun[] = [];
  for (const pass of passes) {
    const run = runs.findLast(
      (each) => each.loop === pass.loop && each.passes.length === pass.pass - 1,
    );
    if (run === undefined) runs.push({ loop: pass.loop, passes: [pass] });
    else run.passes.push(pass);
  }
  return runs;
}

function isAfter(played: Played, pass: LivePass): boolean {
  return played.index >= (played.kind === 'note' ? pass.notesBefore : pass.movesBefore);
}

// The notes and moves inside a run: after its first pass, before the loop's next run, and inside the loop in the project.
function findInRun(played: readonly Played[], run: LoopRun, next: LoopRun | undefined): Played[] {
  const [first] = run.passes;
  const nextFirst = next?.passes[0];
  return played.filter(
    (item) =>
      first !== undefined &&
      isAfter(item, first) &&
      (nextFirst === undefined || !isAfter(item, nextFirst)) &&
      item.mouths.includes(run.loop),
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

/** The loop brackets of one thread: one per run of a loop block that sent passes, over the notes and moves inside that loop, nested loops stacked (11 §6.4). */
export function findLoopBrackets(project: Project, thread: LiveThread): LoopBracket[] {
  const played = playedIn(thread, findParents(project));
  const runs = findRuns(thread.passes);
  const found = runs.flatMap((run, index) => {
    const next = runs.slice(index + 1).find((later) => later.loop === run.loop);
    const inRun = findInRun(played, run, next);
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
