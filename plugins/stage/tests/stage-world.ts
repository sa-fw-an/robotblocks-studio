import { makeBaseStandIns } from '@rbs/kernel';
import type { BaseParts } from '@rbs/kernel';
import type { PlainValue, RunState } from '@rbs/plugin-api';
import { startWithBase } from '../../../base/kernel/tests/test-plugins';
import contents from '../main';
import info from '../plugin';
import { findStage } from '../stage-booking';
import type { StageBlocksService } from '../stage-booking';

const LIVE_RUN = { isHeadless: false };

/** One `api.time.bookVisual` call: the run time and the change to show then. */
type Booking = { at: number; show: () => void };

/** The run as the stage sees it: whether a program runs, and how often Stop was pressed. */
type FakeRun = { status: RunState; stops: number };

/** A headless render the test can switch on: while it is on, the stage records into `recorded`. */
type FakeRender = {
  isOn: boolean;
  recorded: { name: string; runTime: number; data: PlainValue }[];
};

function makeBase(
  settings: Record<string, PlainValue>,
  bookings: Booking[],
  render: FakeRender,
  run: FakeRun,
): BaseParts {
  const standIns = makeBaseStandIns();
  return {
    ...standIns,
    tools: {
      ...standIns.tools,
      stop: () => {
        run.stops += 1;
        run.status = 'stopped';
      },
    },
    engine: {
      ...standIns.engine,
      status: () => run.status,
      isRendering: () => render.isOn,
      record: (name, runTime, data) => render.recorded.push({ name, runTime, data }),
    },
    readSetting: (fullName, setting) => settings[fullName] ?? setting.default,
    findText: (fullKey) => fullKey,
    time: {
      ...standIns.time,
      // The run started at clock time 0, and it is that time now.
      now: () => 0,
      toClockTime: (runTime) => runTime,
      bookVisual: (at, show) => {
        bookings.push({ at, show });
      },
    },
  };
}

function startStageAlone(base: BaseParts) {
  return startWithBase([{ info, load: () => Promise.resolve(contents) }], [info.name], base);
}

/** Starts the stage plugin alone, with a fake clock that records every booking instead of showing it. */
export async function startStageWorld(settings: Record<string, PlainValue> = {}) {
  const bookings: Booking[] = [];
  const render: FakeRender = { isOn: false, recorded: [] };
  const run: FakeRun = { status: 'stopped', stops: 0 };
  const kernel = await startStageAlone(makeBase(settings, bookings, render, run));
  const api = kernel.apiFor(info.name);
  return {
    api,
    bookings,
    render,
    run,
    stage: findStage(api),
    service: api.services.get<StageBlocksService>('stage'),
    // Shows every booking made so far, as the engine does once they are due.
    showBooked: () => {
      for (const booking of bookings.splice(0)) booking.show();
    },
    // In the app the only headless run is a render, which runs its blocks with the render on.
    playAgain: async (isHeadless = false) => {
      await contents.run?.prepare?.(api, { isHeadless });
      render.isOn = isHeadless;
      contents.run?.reset?.(api, { isHeadless });
    },
    // A loop begins again while the end of its last pass still shows.
    loopAgain: () => {
      contents.run?.reset?.(api, { isHeadless: false, isNextPass: true });
    },
    // Messages arrive after the current step, so this waits one step.
    openProject: async () => {
      kernel.messages.send('program.opened', {});
      await Promise.resolve();
    },
    // An edit, undo or redo, as the Program tells it.
    changeProject: async () => {
      kernel.messages.send('program.changed', {});
      await Promise.resolve();
    },
    pressStop: () => {
      contents.run?.stopped?.(api);
    },
    clickStack: async () => {
      await contents.run?.prepare?.(api, LIVE_RUN);
      render.isOn = false;
    },
  };
}
