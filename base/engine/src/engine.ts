import type { BlockId, EngineApi, TimeApi } from '@rbs/plugin-api';
import { createEngineState } from './engine-state';
import {
  clickStack,
  pause,
  play,
  resume,
  setSlow,
  step,
  stop,
  triggerFromOutside,
} from './live-controls';
import type { EngineParts, LiveRun, RunStatus } from './live-run';
import { dueRunTime } from './live-run';
import { endThreadsOnRemovedBlocks } from './program-edits';
import { holdRunUntil } from './run-hold';
import {
  bookDrawing,
  bookHighlight,
  makeVisualQueue,
  showDueDrawings,
  takeDueHighlights,
} from './visual-queue';
import type { Highlight } from './visual-queue';

export type Engine = {
  status(): RunStatus;
  play(seed: number): Promise<void>;
  // The seed is used only when the click starts a new run (06 §3).
  clickStack(top: BlockId, seed: number): Promise<void>;
  stop(): void;
  pause(): void;
  resume(): void;
  // The seed is used only when Step starts a run, as Play does (06 §11).
  step(seed: number): Promise<void>;
  setSlow(secondsPerBlock: number | undefined): void;
  trigger: EngineApi['trigger'];
  // Run time stands still until `ready` settles, then every thread carries on in step (07 §10.2).
  holdRunUntil(ready: Promise<unknown>): Promise<void>;
  // The Program calls this after every edit step (06 §14).
  checkRunningBlocks(): void;
  // The App calls this on every screen frame and draws what it gets (07 §5).
  takeDueHighlights(): Highlight[];
  // The App calls this on every screen frame too: it shows every drawing that is due (07 §5).
  showDueDrawings(): void;
  time: TimeApi;
};

function createLiveRun(parts: EngineParts): LiveRun {
  const live: LiveRun = {
    state: createEngineState({
      ...parts,
      pauseRun: () => {
        pause(live);
      },
      bookHighlight: (runTime, highlight) => {
        bookHighlight(live.visuals, runTime, highlight);
      },
    }),
    parts,
    status: 'stopped',
    runClock: parts.clock,
    providedClock: undefined,
    offset: 0,
    frozenAt: 0,
    holds: 0,
    slowSeconds: undefined,
    lastSlowStep: -Infinity,
    visuals: makeVisualQueue(),
    runNumber: 0,
  };
  return live;
}

function makeTimeApi(live: LiveRun): TimeApi {
  return {
    now: () => live.runClock.now(),
    toClockTime: (runTime) => runTime + live.offset,
    provideClock: (clock) => {
      live.providedClock = clock;
    },
    bookVisual: (runTime, show) => {
      bookDrawing(live.visuals, runTime, show);
    },
  };
}

export function createEngine(parts: EngineParts): Engine {
  const live = createLiveRun(parts);
  return {
    status: () => live.status,
    play: (seed) => play(live, seed),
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
    takeDueHighlights: () => takeDueHighlights(live.visuals, dueRunTime(live)),
    showDueDrawings: () => {
      showDueDrawings(live.visuals, dueRunTime(live));
    },
    time: makeTimeApi(live),
  };
}
