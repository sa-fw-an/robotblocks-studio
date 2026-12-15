import type { PlainValue } from '@rbs/plugin-api';
import type { UserSettings } from '../window/user-settings';
import { readWork, toolWorkSetting, withWork } from './tool-work';
import type { WorkPlace } from './tool-work';

// A tool may save on every click; writing at most once a second keeps the window from redrawing each time.
const WORK_WRITE_DELAY_MS = 1000;

/** Holds one tool's newest work for a moment, then writes it to the user settings. */
export type WorkKeeper = {
  read: (place: WorkPlace) => PlainValue | undefined;
  save: (place: WorkPlace, work: PlainValue) => void;
  // Writes waiting work at once, as when the window closes or the page hides.
  write: () => void;
};

function isSamePlace(one: WorkPlace, other: WorkPlace): boolean {
  return one.project === other.project && one.from === other.from;
}

/** Makes the keeper of one tool's work. */
export function makeWorkKeeper(userSettings: UserSettings, tool: string): WorkKeeper {
  const setting = toolWorkSetting(tool);
  let waiting: { place: WorkPlace; work: PlainValue } | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  function write(): void {
    clearTimeout(timer);
    timer = undefined;
    if (waiting === undefined) return;
    const stored = userSettings.read()[setting];
    void userSettings.change(setting, withWork(stored, waiting.place, waiting.work));
    waiting = undefined;
  }
  return {
    read(place) {
      if (waiting !== undefined && isSamePlace(waiting.place, place)) return waiting.work;
      return readWork(userSettings.read()[setting], place);
    },
    save(place, work) {
      // Work for another tool block is written first, so it is never lost.
      if (waiting !== undefined && !isSamePlace(waiting.place, place)) write();
      waiting = { place, work };
      timer ??= setTimeout(write, WORK_WRITE_DELAY_MS);
    },
    write,
  };
}
