import { PLUGIN_API_VERSION } from '@rbs/plugin-api';
import type { BlockCtx, PluginApi, ServerApi, ServerConnection, ToolWindow } from '@rbs/plugin-api';
import { makePluginApi } from './make-api';
import type { BaseParts, LoadedPlugin } from './make-api';
import { makeMessageBus } from './message-bus';
import { makeEmptyRegistry } from './registry';

// With no upper layers there is no Settings to set a server in, so a plugin sees none and switches off.
// The connection is one object, so a view that reads it sees it stay the same.
const NO_CONNECTION: ServerConnection = { kind: 'off' };

// A new one each time, since a test may change its address.
function makeNoServer(): ServerApi {
  return {
    address: () => null,
    connection: () => NO_CONNECTION,
    watchConnection: () => () => undefined,
  };
}

function notJoinedYet(): never {
  throw new Error('This part of the base is a stand-in here: it is not joined to the Kernel');
}

const NO_TOOLS: BaseParts['tools'] = {
  open: notJoinedYet,
  showBlock: notJoinedYet,
  showPalette: notJoinedYet,
  openSettings: notJoinedYet,
  play: notJoinedYet,
  playProject: notJoinedYet,
  stop: notJoinedYet,
  step: notJoinedYet,
  resume: notJoinedYet,
  canUndo: notJoinedYet,
  undo: notJoinedYet,
};

const NO_ACTIONS: BaseParts['actions'] = {
  list: notJoinedYet,
  run: notJoinedYet,
  rename: notJoinedYet,
  listOffPlugins: notJoinedYet,
  turnOnPlugins: notJoinedYet,
  playFrom: notJoinedYet,
};

const NO_TIME: BaseParts['time'] = {
  now: notJoinedYet,
  toClockTime: notJoinedYet,
  runTimeNow: notJoinedYet,
  // No run has begun, so none passes over anything.
  startedAt: () => 0,
  isSkipped: () => false,
  provideClock: notJoinedYet,
  bookVisual: notJoinedYet,
};

/** Base parts that throw when used, except that no server is set: for loading plugins with no upper layers, as in a plugin's tests. */
export function makeBaseStandIns(): BaseParts {
  return {
    readSetting: notJoinedYet,
    changeUserSetting: notJoinedYet,
    findText: notJoinedYet,
    announce: notJoinedYet,
    notify: notJoinedYet,
    tools: NO_TOOLS,
    server: makeNoServer(),
    actions: NO_ACTIONS,
    files: {
      saveFile: notJoinedYet,
      readFile: notJoinedYet,
      openProject: notJoinedYet,
      openAsNew: notJoinedYet,
      replaceOpen: notJoinedYet,
      blocksPicture: notJoinedYet,
    },
    assets: { store: notJoinedYet, read: notJoinedYet },
    program: { read: notJoinedYet, apply: notJoinedYet, findSlotValues: notJoinedYet },
    sharing: { start: notJoinedYet, watchPlace: notJoinedYet, showPeople: notJoinedYet },
    engine: {
      trigger: notJoinedYet,
      holdRunUntil: notJoinedYet,
      renderHeadless: notJoinedYet,
      isRendering: notJoinedYet,
      status: notJoinedYet,
      listThreads: notJoinedYet,
      record: notJoinedYet,
    },
    time: NO_TIME,
  };
}

const STAND_IN_PLUGIN: LoadedPlugin = {
  info: {
    name: 'stand-in',
    version: 1,
    api: PLUGIN_API_VERSION,
    title: '',
    description: '',
    needs: [],
  },
  contents: {},
  isStarting: false,
};

/** A plugin `api` made the way the Kernel makes one, on base parts that throw when used: for a test to spread and swap the parts it needs. */
export function makeApiStandIns(): PluginApi {
  const parts = {
    registry: makeEmptyRegistry(),
    bus: makeMessageBus(notJoinedYet),
    base: makeBaseStandIns(),
  };
  return makePluginApi(STAND_IN_PLUGIN, parts);
}

/** A block's `ctx` whose every part throws when used, on thread 1 of stack `s1`: for a test to spread and swap the parts it needs. */
export function makeCtxStandIns(): BlockCtx {
  return {
    value: notJoinedYet,
    runMouth: notJoinedYet,
    rehearse: notJoinedYet,
    wait: notJoinedYet,
    waitUntil: notJoinedYet,
    waitUntilTrue: notJoinedYet,
    waitForThreads: notJoinedYet,
    now: notJoinedYet,
    random: notJoinedYet,
    thread: { id: 1, name: 'Stack 1', stack: 's1', home: 's1' },
    block: 'block1',
    memory: notJoinedYet,
    memoryOf: notJoinedYet,
    listThreads: notJoinedYet,
    sharedMemory: notJoinedYet,
    setting: notJoinedYet,
    service: notJoinedYet,
    send: notJoinedYet,
    sendFrom: notJoinedYet,
    trigger: notJoinedYet,
    findStacks: notJoinedYet,
    runStack: notJoinedYet,
    stackDepth: 0,
    isLastBlockOf: notJoinedYet,
    startThread: notJoinedYet,
    stopThread: notJoinedYet,
    program: { read: notJoinedYet, apply: notJoinedYet, findSlotValues: notJoinedYet },
    pause: notJoinedYet,
    fail: notJoinedYet,
  };
}

/** A tool window opened from no block, with nothing kept, whose actions do nothing: for a test to spread and swap the parts it needs. */
export function makeToolWindowStandIn(): ToolWindow {
  return {
    openedFrom: undefined,
    saved: undefined,
    save: () => undefined,
    savedWork: undefined,
    saveWork: () => undefined,
    setUnsavedWork: () => undefined,
    close: () => undefined,
  };
}
