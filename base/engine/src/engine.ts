import type {
  BlockId,
  Booking,
  EngineApi,
  ProgramApi,
  RenderOptions,
  RunState,
  ThreadStatus,
  TimeApi,
} from '@rbs/plugin-api';
import { createEngineState } from './engine-state';
import type { Renders } from './engine-state';
import { asRender, finishHeadless, prepareHeadless } from './headless';
import type { HeadlessResult } from './headless';
import {
  clickStack,
  pause,
  play,
  resume,
  setSlow,
  step,
  triggerFromOutside,
} from './live-controls';
import type { PlayOptions } from './live-controls';
import type { EngineParts, LiveRun } from './live-run';
import { dueRunTime, isFrozen, wakeFrames } from './live-run';
import { endThreadsOnRemovedBlocks } from './program-edits';
import { isSkipped, WHOLE_RUN } from './part';
import { playFrom } from './play-from';
import type { PlayFrom, PlayFromAnswer } from './play-from';
import { holdRunUntil } from './run-hold';
import { stop } from './run-stop';
import { listThreads } from './thread-list';
import {
  bookDrawing,
  bookHighlight,
  isQueueEmpty,
  makeVisualQueue,
  showDueDrawings,
  takeDueHighlights,
} from './visual-queue';
import type { Highlight } from './visual-queue';

export type Engine = {
  status(): RunState;
  // Options play a throwaway project instead of the live one, and pause at blocks.
  play(seed: number, options?: PlayOptions): Promise<void>;
  // Plays from the moment a block first runs, or loops the block. Everything before it runs unheard.
  playFrom(from: PlayFrom): Promise<PlayFromAnswer>;
  // The block that plays again and again now.
  loopedBlock(): BlockId | undefined;
  // The seed is used only when the click starts a new run.
  clickStack(top: BlockId, seed: number): Promise<void>;
  stop(): void;
  pause(): void;
  resume(): void;
  // The seed is used only when Step starts a run, as Play does.
  step(seed: number): Promise<void>;
  setSlow(secondsPerBlock: number | undefined): void;
  trigger: EngineApi['trigger'];
  // Run time stands still until `ready` settles, then every thread carries on in step.
  holdRunUntil(ready: Promise<unknown>): Promise<void>;
  // The Program calls this after every edit step.
  checkRunningBlocks(): void;
  // The App calls this on each screen frame it asks for, and draws what it gets.
  takeDueHighlights(): Highlight[];
  // The App calls this on the same screen frames: it shows every drawing that is due.
  showDueDrawings(): void;
  // Calls `listener` when a visual is booked, or run time moves on after a pause: the App then asks for a screen frame.
  onVisualsComing(listener: () => void): () => void;
  // True while a booked visual will come due by itself, so the App needs the next screen frame too.
  hasVisualsComing(): boolean;
  time: TimeApi;
  // Every thread of the live run, for the Status tool.
  listThreads(): ThreadStatus[];
  // A headless render of the project in `program`, a throwaway copy.
  render(program: ProgramApi, options?: RenderOptions): Promise<HeadlessResult>;
  // True only while a render or a rehearsal runs blocks, so booking services know to record.
  isRendering(): boolean;
  // The Kernel has already checked the name belongs to the plugin that records it.
  record(booking: Booking): void;
};

function createLiveRun(parts: EngineParts): LiveRun {
  const live: LiveRun = {
    state: createEngineState({
      ...parts,
      pauseRun: (block) => {
        // A pause before the heard part would stop the run where nobody asked to be.
        if (live.catchUpBegan === undefined) pause(live, block);
      },
      bookHighlight: (runTime, highlight) => {
        bookHighlight(live.visuals, runTime, highlight);
        wakeFrames(live);
      },
    }),
    parts,
    status: 'stopped',
    runClock: parts.clock,
    providedClock: undefined,
    offset: 0,
    frozenAt: 0,
    isFrozenAtBlock: false,
    holds: 0,
    slowSeconds: undefined,
    lastSlowStep: -Infinity,
    visuals: makeVisualQueue(),
    frameListeners: new Set(),
    runNumber: 0,
    isPreparing: false,
    part: WHOLE_RUN,
    loop: undefined,
    catchUpBegan: undefined,
    catchUpSeconds: 0,
    cancelSearch: undefined,
  };
  return live;
}

function makeTimeApi(live: LiveRun): TimeApi {
  return {
    now: () => live.runClock.now(),
    toClockTime: (runTime) => runTime + live.offset,
    runTimeNow: () => live.runClock.now() - live.offset,
    startedAt: () => live.part.startAt,
    isSkipped: (runTime = live.state.currentTime) => isSkipped(live.part, runTime),
    provideClock: (clock) => {
      live.providedClock = clock;
    },
    bookVisual: (runTime, show) => {
      bookDrawing(live.visuals, runTime, show);
      wakeFrames(live);
    },
  };
}

// The seed is the one asked for, else the project's fixed `app.seed`, else 0.
function renderSeed(program: ProgramApi, options: RenderOptions): number {
  const fixedSeed = program.read().settings.app?.seed;
  return options.seed ?? (typeof fixedSeed === 'number' ? fixedSeed : 0);
}

async function render(
  live: LiveRun,
  program: ProgramApi,
  options: RenderOptions = {},
): Promise<HeadlessResult> {
  const prepared = await prepareHeadless({
    ...live.parts,
    readProject: () => program.read(),
    program,
  });
  const { renders } = live.state;
  prepared.state.renders = renders;
  return asRender(renders, prepared.state, () =>
    finishHeadless(prepared, { ...options, seed: renderSeed(program, options) }),
  );
}

function record(renders: Renders, booking: Booking): void {
  if (renders.running === undefined) {
    throw new Error(`${booking.name} was recorded outside a render`);
  }
  renders.running.bookings.push(booking);
}

type VisualsPart = Pick<
  Engine,
  'takeDueHighlights' | 'showDueDrawings' | 'onVisualsComing' | 'hasVisualsComing'
>;

// What the App's screen frames use.
function makeVisualsPart(live: LiveRun): VisualsPart {
  return {
    takeDueHighlights: () => takeDueHighlights(live.visuals, dueRunTime(live)),
    showDueDrawings: () => {
      showDueDrawings(live.visuals, dueRunTime(live));
    },
    onVisualsComing: (listener) => {
      live.frameListeners.add(listener);
      return () => {
        live.frameListeners.delete(listener);
      };
    },
    hasVisualsComing: () => !isFrozen(live) && !isQueueEmpty(live.visuals),
  };
}

export function createEngine(parts: EngineParts): Engine {
  const live = createLiveRun(parts);
  const { renders } = live.state;
  return {
    status: () => live.status,
    play: async (seed, options) => {
      await play(live, seed, options);
    },
    playFrom: (from) => playFrom(live, from),
    loopedBlock: () => live.loop?.block,
    clickStack: (top, seed) => clickStack(live, top, seed),
    stop: () => {
      stop(live);
    },
    pause: () => {
      pause(live);
    },
    resume: () => {
      resume(live);
    },
    step: (seed) => step(live, seed),
    setSlow: (secondsPerBlock) => {
      setSlow(live, secondsPerBlock);
    },
    trigger: (name, data, options) => {
      triggerFromOutside(live, name, data, options);
    },
    holdRunUntil: (ready) => holdRunUntil(live, ready),
    checkRunningBlocks: () => {
      endThreadsOnRemovedBlocks(live.state);
    },
    ...makeVisualsPart(live),
    time: makeTimeApi(live),
    listThreads: () => listThreads(live.state),
    render: (program, options) => render(live, program, options),
    isRendering: () => renders.running !== undefined,
    record: (booking) => {
      record(renders, booking);
    },
  };
}
