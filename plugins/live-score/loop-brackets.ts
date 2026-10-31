import type { BlockId, Project } from '@rbs/plugin-api';
import type { LiveThread } from './live-score';

/** A loop bracket: the block whose mouth repeated, the run times it spans, its passes, when each pass after the first starts, and how high it stacks (0 is lowest). */
export type LoopBracket = {
  loop: BlockId;
  start: number;
  end: number;
  passes: number;
  passStarts: number[];
  level: number;
};

/** A note or a move that played: its block, its run times, and the blocks with a mouth it sits in, innermost first. */
type Played = { block: BlockId; start: number; end: number; mouths: BlockId[] };

/** The notes and moves in a row inside one block's mouth, with no other note between them. */
type LoopRun = { loop: BlockId; played: Played[] };

type Parent = { parent: BlockId; isInMouth: boolean };

// The project keeps only downward links (05 §3.1), so each block's parent is found from them.
function findParents(project: Project): Map<BlockId, Parent> {
  const parents = new Map<BlockId, Parent>();
  for (const [id, block] of Object.entries(project.blocks)) {
    if (block.next !== undefined) parents.set(block.next, { parent: id, isInMouth: false });
    for (const child of Object.values(block.inside ?? {})) {
      parents.set(child, { parent: id, isInMouth: true });
    }
  }
  return parents;
}

function mouthsAround(parents: Map<BlockId, Parent>, block: BlockId): BlockId[] {
  const mouths: BlockId[] = [];
  for (let found = parents.get(block); found !== undefined; found = parents.get(found.parent)) {
    if (found.isInMouth) mouths.push(found.parent);
  }
  return mouths;
}

// Notes and moves together, in time order. A move takes no time, so one at the moment a note
// starts ran before that note: it goes first.
function playedIn(thread: LiveThread, parents: Map<BlockId, Parent>): Played[] {
  const notes = thread.notes.map((note) => ({
    block: note.block,
    start: note.start,
    end: note.start + note.length,
  }));
  const moves = thread.moves.map((move) => ({ block: move.block, start: move.at, end: move.at }));
  return [...moves, ...notes]
    .toSorted((first, second) => first.start - second.start)
    .map((played) => ({ ...played, mouths: mouthsAround(parents, played.block) }));
}

function findRuns(played: readonly Played[]): LoopRun[] {
  const runs: LoopRun[] = [];
  const open = new Map<BlockId, { run: LoopRun; lastIndex: number }>();
  played.forEach((item, index) => {
    for (const loop of item.mouths) {
      const current = open.get(loop);
      if (current?.lastIndex === index - 1) {
        current.run.played.push(item);
        current.lastIndex = index;
      } else {
        const run = { loop, played: [item] };
        runs.push(run);
        open.set(loop, { run, lastIndex: index });
      }
    }
  });
  return runs;
}

// A pass starts each time the run's first block plays again (11 §6.4).
function bracketOf(run: LoopRun): LoopBracket | undefined {
  const [first] = run.played;
  if (first === undefined) return undefined;
  const starts = run.played.filter((item) => item.block === first.block).map((item) => item.start);
  if (starts.length < 2) return undefined;
  const end = Math.max(...run.played.map((item) => item.end));
  const passStarts = starts.slice(1);
  return { loop: run.loop, start: first.start, end, passes: starts.length, passStarts, level: 0 };
}

// Nested loops stack: a bracket sits one level above each shown bracket inside it.
function levelOf(run: LoopRun, shown: ReadonlySet<BlockId>): number {
  const levels = run.played.map((item) =>
    item.mouths.filter((mouth) => shown.has(mouth)).indexOf(run.loop),
  );
  return Math.max(...levels);
}

/** The loop brackets of one thread: each block with a mouth whose notes and moves played more than once in a row, found by walking up from their blocks in the project (11 §6.4). */
export function findLoopBrackets(project: Project, thread: LiveThread): LoopBracket[] {
  // The thread's own Start block runs its mouth once, so it is never a loop, even round a loop.
  const runs = findRuns(playedIn(thread, findParents(project))).filter(
    (run) => run.loop !== thread.stack,
  );
  const found = runs.flatMap((run) => {
    const bracket = bracketOf(run);
    return bracket === undefined ? [] : [{ run, bracket }];
  });
  const shown = new Set(found.map((each) => each.run.loop));
  return found.map(({ run, bracket }) => ({ ...bracket, level: levelOf(run, shown) }));
}
