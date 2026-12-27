import type { BlockId } from '@rbs/plugin-api';
import { beginCatchUp } from './catch-up';
import { beginRun, getReady, useProgram } from './live-controls';
import { isLongEnough } from './live-loop';
import type { LiveRun } from './live-run';
import { advanceSearch, startSearch } from './part-search';
import type { PartSearch, SoughtBlock } from './part-search';
import { startPlayRun } from './run-start';
import { stop } from './run-stop';
import { clearVisualQueue } from './visual-queue';

// Nothing sounds yet, so most of each tick may go to the search.
const SEARCH_BUDGET_MILLISECONDS = 20;

/** What to play from: a block, and whether to play it again and again. The seed is the run's, as for Play. */
export type PlayFrom = { block: BlockId; seed: number; isLooping: boolean };

/** How asking to play from a block went. `cancelled` means Stop, Play or a tap came first. */
export type PlayFromAnswer = 'playing' | 'notReached' | 'takesNoTime' | 'cancelled';

// Gives undefined when something else stopped the search.
async function searchNow(live: LiveRun, sought: SoughtBlock): Promise<PartSearch | undefined> {
  const { runNumber } = live;
  const { search, ready } = startSearch(live, sought);
  await ready;
  if (runNumber !== live.runNumber) return undefined;
  return new Promise((resolve) => {
    const finish = (found: PartSearch | undefined): void => {
      live.parts.timer.stop();
      live.cancelSearch = undefined;
      resolve(found);
    };
    const look = (): void => {
      advanceSearch(live, search, SEARCH_BUDGET_MILLISECONDS);
      if (search.answer !== undefined) finish(search);
    };
    live.cancelSearch = () => {
      finish(undefined);
    };
    live.parts.timer.start(look);
    look();
  });
}

/** Plays the project from the moment this block first runs, or loops the block. Stops what plays first, as Play does. */
export async function playFrom(live: LiveRun, from: PlayFrom): Promise<PlayFromAnswer> {
  const { block, seed, isLooping } = from;
  stop(live);
  useProgram(live, {});
  const search = await searchNow(live, { block, seed, needsEnd: isLooping });
  if (search?.answer === undefined) return 'cancelled';
  const part = search.answer;
  if (part === 'notReached') return 'notReached';
  if (!isLongEnough(part)) return 'takesNoTime';
  if (!(await getReady(live))) return 'cancelled';
  clearVisualQueue(live.visuals, part.startAt);
  live.part = part;
  live.catchUpSeconds = 0;
  if (isLooping) {
    live.loop = { block, seed, project: search.project, search: undefined, nextPart: part };
  }
  startPlayRun(live.state, seed, { isHeadless: false });
  beginRun(live);
  beginCatchUp(live);
  return 'playing';
}
