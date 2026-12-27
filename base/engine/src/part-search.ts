import type { BlockId, EndReason, Project } from '@rbs/plugin-api';
import { asRender, prepareHeadless, runNextThread, startHeadless } from './headless';
import type { PreparedRun } from './headless';
import type { LiveRun } from './live-run';
import type { HeardPart } from './part';

/** Which block to find, in a run with this seed. Only a loop needs the end, and finding it takes longer. */
export type SoughtBlock = { block: BlockId; seed: number; needsEnd: boolean };

/** A headless run that looks for a block's first run, a slice at a time, so a long project never freezes the page. */
export type PartSearch = SoughtBlock & {
  project: Project;
  // Undefined while the plugins get ready.
  run: PreparedRun | undefined;
  answer: HeardPart | 'notReached' | undefined;
};

async function beginSearch(live: LiveRun, search: PartSearch): Promise<void> {
  search.run = undefined;
  const program = live.parts.copyProgram();
  const run = await prepareHeadless({ ...live.parts, readProject: () => program.read(), program });
  const { renders } = live.state;
  run.state.renders = renders;
  asRender(renders, run.state, () => {
    startHeadless(run, { seed: search.seed, timeBlocks: [search.block] });
  });
  search.run = run;
}

/** Makes a search of the live project. It looks nowhere until `ready`, and then only in `advanceSearch`. */
export function startSearch(
  live: LiveRun,
  sought: SoughtBlock,
): { search: PartSearch; ready: Promise<void> } {
  const project = live.parts.readProject();
  const search: PartSearch = { ...sought, project, run: undefined, answer: undefined };
  return { search, ready: beginSearch(live, search) };
}

function readAnswer(
  { needsEnd }: PartSearch,
  { state }: PreparedRun,
  endReason: EndReason | undefined,
): PartSearch['answer'] {
  const first = state.blockTimes[0];
  if (first === undefined) return endReason === undefined ? undefined : 'notReached';
  const startAt = first.start;
  if (!needsEnd) return { startAt, endAt: Infinity };
  if (first.end !== undefined) return { startAt, endAt: first.end };
  // An error or a stop inside the block ended its thread just now, so the part ends there.
  if (!state.threads.has(first.thread)) return { startAt, endAt: state.latestTime };
  return endReason === undefined ? undefined : { startAt, endAt: Infinity };
}

/** Looks further for about this many milliseconds. `answer` is filled in once it is known. */
export function advanceSearch(live: LiveRun, search: PartSearch, milliseconds: number): void {
  const { run } = search;
  if (run === undefined || search.answer !== undefined) return;
  const { renders } = live.state;
  // Plugins keep one set of things for renders, and another render has just used it.
  if (renders.latest !== run.state) {
    void beginSearch(live, search);
    return;
  }
  asRender(renders, run.state, () => {
    const sliceStart = performance.now();
    while (search.answer === undefined) {
      search.answer = readAnswer(search, run, runNextThread(run));
      if (performance.now() - sliceStart >= milliseconds) return;
    }
  });
}
