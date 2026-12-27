import { isPlainObject } from '@rbs/plugin-api';
import type { BlockId, BlockTime, HeadlessRender, PluginApi, Project } from '@rbs/plugin-api';
import type { MusicBarsService, PlayedBar } from '../music/services';
import type { ScoreService } from '../score/services';
import {
  calledAction,
  listMouth,
  listStarts,
  onlyMouth,
  readDefinitions,
  REPEAT_BLOCK,
  startMouth,
} from './song-blocks';
import type { Definitions, Mouth } from './song-blocks';

/** How long a block lasted: in seconds, or `cut` when it still played as the render ended, or `failed` when an error ended it. */
export type Length = number | 'cut' | 'failed';

/** What a silent run told about the song. */
export type SongTimes = {
  // Only blocks that ran. Each is timed by its first run.
  lengths: ReadonlyMap<BlockId, Length>;
  // The mouth each Start's song is in: its own, or one of a block that holds the whole song, like `set instrument`.
  homes: ReadonlyMap<BlockId, Mouth>;
  // The bars of the first stack that counts any.
  bars: readonly PlayedBar[];
  hasFailed: boolean;
};

// The song is read up to here, as the exporters cut it, so `forever` ends.
const LONGEST_SECONDS = 600;
// A silent run blocks the page. A song needs far fewer blocks, so only a program that never stops counting or drawing is cut here.
const MOST_BLOCKS = 500_000;
/** Times this close are the same: adding up note lengths leaves tiny differences. */
export const SAME_TIME_SECONDS = 0.001;

type Runs = ReadonlyMap<BlockId, readonly BlockTime[]>;

function groupByBlock(times: readonly BlockTime[]): Runs {
  const runs = new Map<BlockId, BlockTime[]>();
  for (const time of times) {
    const found = runs.get(time.block);
    if (found === undefined) runs.set(time.block, [time]);
    else found.push(time);
  }
  return runs;
}

// The mouth of the one block that could hold the whole song. A `repeat` is a box of its own, and beside a part or another holder no block holds everything.
function innerMouth(
  project: Project,
  definitions: Definitions,
  chain: readonly BlockId[],
): Mouth | undefined {
  const mouths = chain.flatMap((id) => onlyMouth(project, definitions, id) ?? []);
  const [only, ...others] = mouths;
  if (only === undefined || others.length > 0) return undefined;
  if (project.blocks[only.block]?.name === REPEAT_BLOCK) return undefined;
  return chain.some((id) => calledAction(project.blocks[id]) !== undefined) ? undefined : only;
}

function listBlocksToTime(project: Project, definitions: Definitions, mouth: Mouth): BlockId[] {
  const chain = listMouth(project, mouth);
  const inner = innerMouth(project, definitions, chain);
  // The parts in a `repeat` too, so their boxes keep their width when the `repeat` goes.
  const repeated = chain.flatMap((id) =>
    project.blocks[id]?.name === REPEAT_BLOCK ? listMouth(project, { block: id, mouth: 'do' }) : [],
  );
  const all = [...chain, ...repeated];
  return inner === undefined ? all : [...all, ...listBlocksToTime(project, definitions, inner)];
}

function lengthOf(run: BlockTime, isCut: boolean): Length {
  if (run.end !== undefined) return run.end - run.start;
  return isCut ? 'cut' : 'failed';
}

// Whether a holder only plays its blocks once, in order, one after another. A tie or a tuplet times them its own way.
function playsAsWritten(runs: Runs, holder: BlockId, inside: readonly BlockId[]): boolean {
  const outer = runs.get(holder)?.[0];
  if (outer === undefined) return false;
  let at = outer.start;
  for (const id of inside) {
    const [run, ...more] = runs.get(id) ?? [];
    if (run === undefined) return outer.end === undefined;
    if (more.length > 0 || Math.abs(run.start - at) > SAME_TIME_SECONDS) return false;
    if (run.end === undefined) return outer.end === undefined;
    at = run.end;
  }
  return outer.end !== undefined && Math.abs(outer.end - at) < SAME_TIME_SECONDS;
}

function findHome(project: Project, definitions: Definitions, runs: Runs, mouth: Mouth): Mouth {
  const chain = listMouth(project, mouth);
  const inner = innerMouth(project, definitions, chain);
  if (inner === undefined) return mouth;
  const isAllInside = chain.every((id) => {
    const run = runs.get(id)?.[0];
    return id === inner.block || run === undefined || run.end === run.start;
  });
  if (!isAllInside || !playsAsWritten(runs, inner.block, listMouth(project, inner))) return mouth;
  return findHome(project, definitions, runs, inner);
}

// Thread ids count up from 1, in the order threads start.
function firstThreadOf({ messages }: HeadlessRender, stack: BlockId): number {
  const threads = messages.filter(({ name }) => name === 'run.threadStarted');
  return threads.findIndex(({ data }) => isPlainObject(data) && data.stack === stack) + 1;
}

const BAR_MESSAGES = ['music.notePlayed', 'music.meterChanged'];

function readBars(api: PluginApi, project: Project, render: HeadlessRender, start: BlockId) {
  const thread = firstThreadOf(render, start);
  const messages = render.messages.filter(
    ({ name, data }) =>
      BAR_MESSAGES.includes(name) && isPlainObject(data) && data.thread === thread,
  );
  const pickup = api.services.find<ScoreService>('score')?.pickupOf(project, start);
  const bars = api.services.get<MusicBarsService>('music.bars');
  return bars.readBars(messages, { pickup, endAt: render.endTime });
}

/** Plays the project silently and reads how long each block of its Starts lasts, and where the bars fall. */
export async function readSongTimes(api: PluginApi): Promise<SongTimes> {
  const project = api.program.read();
  const definitions = readDefinitions(api.blocks);
  const starts = listStarts(project);
  const timeBlocks = starts.flatMap((start) =>
    listBlocksToTime(project, definitions, startMouth(start)),
  );
  const render = await api.engine.renderHeadless(project, {
    maxTime: LONGEST_SECONDS,
    maxBlocks: MOST_BLOCKS,
    timeBlocks,
  });
  const runs = groupByBlock(render.blockTimes ?? []);
  const isCut = render.endReason === 'timeLimit' || render.endReason === 'blockLimit';
  let bars: PlayedBar[] = [];
  for (const start of starts) {
    if (bars.length === 0) bars = readBars(api, project, render, start);
  }
  return {
    lengths: new Map(
      [...runs].flatMap(([id, [run]]) => (run === undefined ? [] : [[id, lengthOf(run, isCut)]])),
    ),
    homes: new Map(
      starts.map((start) => [start, findHome(project, definitions, runs, startMouth(start))]),
    ),
    bars,
    hasFailed: render.messages.some(({ name }) => name === 'run.blockFailed'),
  };
}
