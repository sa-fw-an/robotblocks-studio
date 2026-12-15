import type { BaseParts } from './make-api';

function notJoinedYet(): never {
  throw new Error('This part of the base is a stand-in here: it is not joined to the Kernel');
}

/** Base parts that throw when used, except that no server is set: for loading plugins with no upper layers, as in a plugin's loads test. */
export function makeBaseStandIns(): BaseParts {
  return {
    readSetting: notJoinedYet,
    changeUserSetting: notJoinedYet,
    findText: notJoinedYet,
    announce: notJoinedYet,
    notify: notJoinedYet,
    tools: { open: notJoinedYet, showBlock: notJoinedYet, play: notJoinedYet },
    // With no upper layers there is no Settings to set a server in, so a plugin sees none and switches off.
    server: { address: () => null },
    files: { saveFile: notJoinedYet, readFile: notJoinedYet, openProject: notJoinedYet },
    assets: { store: notJoinedYet, read: notJoinedYet },
    program: { read: notJoinedYet, apply: notJoinedYet, findSlotValues: notJoinedYet },
    engine: {
      trigger: notJoinedYet,
      holdRunUntil: notJoinedYet,
      renderHeadless: notJoinedYet,
      isRendering: notJoinedYet,
      status: notJoinedYet,
      listThreads: notJoinedYet,
      record: notJoinedYet,
    },
    time: {
      now: notJoinedYet,
      toClockTime: notJoinedYet,
      provideClock: notJoinedYet,
      bookVisual: notJoinedYet,
    },
  };
}
