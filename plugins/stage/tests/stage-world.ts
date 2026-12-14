import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import type { BaseParts } from '@rbs/kernel';
import type { PlainValue } from '@rbs/plugin-api';
import contents from '../main';
import info from '../plugin';
import { findStage } from '../stage-booking';
import type { StageBlocksService } from '../stage-booking';

const LIVE_RUN = { isHeadless: false };

/** One `api.time.bookVisual` call: the run time and the change to show then. */
type Booking = { at: number; show: () => void };

/** A headless render the test can switch on: while it is on, the stage records into `recorded`. */
type FakeRender = {
  isOn: boolean;
  recorded: { name: string; runTime: number; data: PlainValue }[];
};

function makeBase(
  settings: Record<string, PlainValue>,
  bookings: Booking[],
  render: FakeRender,
): BaseParts {
  const standIns = makeBaseStandIns();
  return {
    ...standIns,
    engine: {
      ...standIns.engine,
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

/** Starts the stage plugin alone, with a fake clock that records every booking instead of showing it. */
export async function startStageWorld(settings: Record<string, PlainValue> = {}) {
  const bookings: Booking[] = [];
  const render: FakeRender = { isOn: false, recorded: [] };
  const kernel = await startPlugins({
    catalog: [{ info, load: () => Promise.resolve(contents) }],
    chosen: [info.name],
    base: makeBase(settings, bookings, render),
    reportError: (error) => {
      throw error;
    },
  });
  const api = kernel.apiFor(info.name);
  return {
    api,
    bookings,
    render,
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
    // Messages arrive after the current step, so this waits one step.
    openProject: async () => {
      kernel.messages.send('program.opened', {});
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
