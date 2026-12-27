import type { BlockId, Project } from '@rbs/plugin-api';
import { beginCatchUp, catchUp } from './catch-up';
import { sendRunMessage } from './engine-state';
import { dueRunTime, horizonRunTime } from './live-run';
import type { LiveRun } from './live-run';
import { lastMoment, nextThreadInPart } from './part';
import type { HeardPart } from './part';
import { advanceSearch, startSearch } from './part-search';
import type { PartSearch } from './part-search';
import { startPlayRun } from './run-start';
import { stop } from './run-stop';
import { endThread } from './threads';
import { moveToNextPass } from './visual-queue';

// A shorter part would be a buzz, and the passes could not keep up.
const SHORTEST_LOOP_SECONDS = 0.05;
const SEARCH_BUDGET_MILLISECONDS = 8;
// One slow catch-up must not make every later edit wait long to be heard.
const MOST_LEAD_SECONDS = 1;

/** The part that plays again and again: the block, and its times in the project as it is now. */
export type LiveLoop = {
  block: BlockId;
  seed: number;
  // The project the times were found in, or are being looked for in.
  project: Project;
  search: PartSearch | undefined;
  // What the next pass plays. Undefined once an edit left nothing to loop.
  nextPart: HeardPart | undefined;
};

export function isLongEnough({ startAt, endAt }: HeardPart): boolean {
  return endAt - startAt >= SHORTEST_LOOP_SECONDS;
}

/** After an edit, looks for the block's times again, a little on each tick, while the pass plays on. */
export function followEdits(live: LiveRun): void {
  const { loop } = live;
  if (loop === undefined) return;
  const project = live.parts.readProject();
  if (project !== loop.project) {
    loop.project = project;
    const { block, seed } = loop;
    const { search, ready } = startSearch(live, { block, seed, needsEnd: true });
    loop.search = search;
    void ready;
  }
  if (loop.search === undefined) return;
  advanceSearch(live, loop.search, SEARCH_BUDGET_MILLISECONDS);
  const { answer } = loop.search;
  if (answer === undefined) return;
  loop.search = undefined;
  loop.nextPart = answer !== 'notReached' && isLongEnough(answer) ? answer : undefined;
}

/** How far ahead to run: the usual look-ahead, or to the end of the pass once the next one must begin to be on time. */
export function passHorizon(live: LiveRun): number {
  const horizon = horizonRunTime(live);
  if (live.loop === undefined) return horizon;
  const lead = Math.min(live.catchUpSeconds, MOST_LEAD_SECONDS);
  return horizon + lead >= live.part.endAt ? live.part.endAt : horizon;
}

function findNextPart({ loop, parts }: LiveRun): HeardPart | undefined {
  if (loop === undefined || parts.readProject().blocks[loop.block] === undefined) return undefined;
  return loop.nextPart;
}

// The new pass's start lands on the clock time of this one's end. Sounds already booked ring on.
function beginNextPass(live: LiveRun, seed: number, nextPart: HeardPart): void {
  const { state, part } = live;
  // A thread ends at the current time, so its glow goes out before the next pass lights its own.
  state.currentTime = lastMoment(part);
  for (const thread of [...state.threads.values()]) endThread(state, thread);
  sendRunMessage(state, 'run.passEnded', {}, { runTime: part.endAt });
  moveToNextPass(live.visuals, part.endAt, nextPart.startAt);
  live.offset += part.endAt - nextPart.startAt;
  live.part = nextPart;
  const { runEdits } = state;
  startPlayRun(state, seed, { isHeadless: false, isNextPass: true });
  // The edits of every pass count together, or a loop would never reach the limit.
  state.runEdits = runEdits;
  beginCatchUp(live);
}

/** At the end of a pass, begins the next one, or stops once the end is heard when nothing is left to loop. */
export function loopAround(live: LiveRun): void {
  const { loop, part } = live;
  if (loop === undefined || live.catchUpBegan !== undefined) return;
  if (nextThreadInPart(live) !== undefined) return;
  // Slow counts steps, not seconds, so its pass is over when no step is left.
  if (live.slowSeconds === undefined && passHorizon(live) < part.endAt) return;
  const nextPart = findNextPart(live);
  if (nextPart !== undefined) {
    beginNextPass(live, loop.seed, nextPart);
    catchUp(live);
  } else if (live.slowSeconds !== undefined || dueRunTime(live) >= part.endAt) {
    stop(live);
  }
}

/** Gets a Step ready for its block: through what is unheard, and into the next pass when this one has no step left. */
export function reachNextStep(live: LiveRun): void {
  if (live.loop !== undefined && nextThreadInPart(live) === undefined) {
    const nextPart = findNextPart(live);
    if (nextPart === undefined) {
      stop(live);
      return;
    }
    beginNextPass(live, live.loop.seed, nextPart);
  }
  if (live.catchUpBegan === undefined) return;
  live.state.blocksAllowed = Infinity;
  catchUp(live, Infinity);
}
