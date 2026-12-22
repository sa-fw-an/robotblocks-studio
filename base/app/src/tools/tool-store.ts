import type { BlockId } from '@rbs/plugin-api';

/** One open tool window. There is one per tool, named by the tool's full name. */
export type OpenTool = {
  tool: string;
  openedFrom: BlockId | undefined;
  hasUnsavedWork: boolean;
  // How many windows were open before it: its first place steps by this, so coming to the front never moves it.
  openBefore: number;
  // True while the window asks "close without making blocks?".
  isAskingToClose: boolean;
  // A tool block clicked while the tool had unsaved work: yes to the question opens it fresh for that block.
  waitingBlock: BlockId | undefined;
  // How many times a tool block opened it: the tool's view is drawn fresh each time, so it reads its block again.
  openCount: number;
  // Put away in the tray: the window stays open, with its work, but doesn't show.
  isMinimized: boolean;
};

/** The open tool windows, the last one on top, and the ways to change them. Tools also ask it to show a block. */
export type ToolStore = {
  read: () => readonly OpenTool[];
  /** Calls `listener` after every change. Gives back a function that stops listening. */
  subscribe: (listener: () => void) => () => void;
  /** Opens a tool, or brings its open window to the front, back from the tray if it was minimized. From a
   * tool block it draws the tool fresh for that block, asking first while the tool has unsaved work. */
  open: (tool: string, options?: { openedFrom?: BlockId }) => void;
  bringToFront: (tool: string) => void;
  /** Puts the window away in the tray, keeping its work. */
  minimize: (tool: string) => void;
  /** Brings a minimized window back from the tray, on top of the others. */
  restore: (tool: string) => void;
  setUnsavedWork: (tool: string, hasUnsavedWork: boolean) => void;
  /** Another project opened: the tool block that opened this window isn't in it. */
  forgetBlock: (tool: string) => void;
  /** Closes the window, or asks first while the tool has unsaved work. */
  askToClose: (tool: string) => void;
  /** The answer to that question: yes closes, no keeps the window open. */
  answerClose: (tool: string, isYes: boolean) => void;
  /** Closes every window whose tool is no longer on, as after a plugin is turned off. */
  closeAllBut: (tools: ReadonlySet<string>) => void;
  /** Asks the window to show a block in the editor, for a plugin's `api.tools.showBlock`. */
  showBlock: (block: BlockId) => void;
  /** Calls `listener` with each block a tool asks to show. Gives back a function that stops listening. */
  listenForShownBlocks: (listener: (block: BlockId) => void) => () => void;
  /** Asks the window to show a palette by its full name, for a plugin's `api.tools.showPalette`. */
  showPalette: (palette: string) => void;
  /** Calls `listener` with each palette a plugin asks to show. Gives back a function that stops listening. */
  listenForShownPalettes: (listener: (palette: string) => void) => () => void;
  /** Asks the window to open Settings, for a plugin's `api.tools.openSettings`. */
  openSettings: () => void;
  /** Calls `listener` each time a plugin asks for Settings. Gives back a function that stops listening. */
  listenForSettings: (listener: () => void) => () => void;
};

type Change = (open: readonly OpenTool[]) => readonly OpenTool[];

function without(open: readonly OpenTool[], tool: string): OpenTool[] {
  return open.filter((shown) => shown.tool !== tool);
}

// The one clicked last is on top: it is drawn last.
function toFront(open: readonly OpenTool[], tool: string): readonly OpenTool[] {
  const shown = open.find((candidate) => candidate.tool === tool);
  if (shown === undefined || open.at(-1) === shown) return open;
  return [...without(open, tool), shown];
}

function update(open: readonly OpenTool[], tool: string, fields: Partial<OpenTool>): OpenTool[] {
  return open.map((shown) => (shown.tool === tool ? { ...shown, ...fields } : shown));
}

// Not asking the close question, with no tool block waiting.
const NOT_ASKING = { isAskingToClose: false, waitingBlock: undefined };

function reopen(shown: OpenTool, openedFrom: BlockId): OpenTool {
  const openCount = shown.openCount + 1;
  return { ...shown, ...NOT_ASKING, openedFrom, openCount, hasUnsavedWork: false };
}

// A window opened again from the Tools list just comes to the front, keeping its work.
// So does one already asking its close question: that question is answered first.
function openTool(open: readonly OpenTool[], tool: string, openedFrom?: BlockId): OpenTool[] {
  const found = open.find((candidate) => candidate.tool === tool);
  const others = without(open, tool);
  if (found === undefined) {
    const openBefore = open.length;
    const fresh = { tool, openedFrom, hasUnsavedWork: false, openBefore, openCount: 0 };
    return [...others, { ...fresh, ...NOT_ASKING, isMinimized: false }];
  }
  const shown = { ...found, isMinimized: false };
  if (openedFrom === undefined || shown.isAskingToClose) return [...others, shown];
  if (!shown.hasUnsavedWork) return [...others, reopen(shown, openedFrom)];
  return [...others, { ...shown, isAskingToClose: true, waitingBlock: openedFrom }];
}

// Yes closes the window, or opens it fresh for the tool block that was waiting; No keeps it as it is.
function answerClose(open: readonly OpenTool[], tool: string, isYes: boolean): OpenTool[] {
  const shown = open.find((candidate) => candidate.tool === tool);
  if (shown === undefined) return [...open];
  if (!isYes) return update(open, tool, NOT_ASKING);
  if (shown.waitingBlock === undefined) return without(open, tool);
  return update(open, tool, reopen(shown, shown.waitingBlock));
}

function askToClose(open: readonly OpenTool[], tool: string): readonly OpenTool[] {
  const shown = open.find((candidate) => candidate.tool === tool);
  if (shown?.hasUnsavedWork === true) return update(open, tool, { isAskingToClose: true });
  return without(open, tool);
}

// Tools ask to show a block; the window listens and shows it.
function makeBlockShowing(): Pick<ToolStore, 'showBlock' | 'listenForShownBlocks'> {
  const listeners = new Set<(block: BlockId) => void>();
  return {
    showBlock: (block) => {
      // A copy, since showing a block redraws the window, which listens again.
      for (const listener of [...listeners]) listener(block);
    },
    listenForShownBlocks(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

// Plugins ask to show a palette; the window listens and opens it.
function makePaletteShowing(): Pick<ToolStore, 'showPalette' | 'listenForShownPalettes'> {
  const listeners = new Set<(palette: string) => void>();
  return {
    showPalette: (palette) => {
      for (const listener of [...listeners]) listener(palette);
    },
    listenForShownPalettes(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

// Plugins ask for Settings; the window listens and opens it.
function makeSettingsOpening(): Pick<ToolStore, 'openSettings' | 'listenForSettings'> {
  const { subscribe, tellAll } = makeListeners();
  return { openSettings: tellAll, listenForSettings: subscribe };
}

// The views that redraw after each change to the store.
function makeListeners(): Pick<ToolStore, 'subscribe'> & { tellAll: () => void } {
  const listeners = new Set<() => void>();
  return {
    tellAll: () => {
      for (const listener of listeners) listener();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

function makeTrayActions(change: (next: Change) => void): Pick<ToolStore, 'minimize' | 'restore'> {
  return {
    minimize: (tool) => {
      change((now) => update(now, tool, { isMinimized: true }));
    },
    restore: (tool) => {
      change((now) => toFront(update(now, tool, { isMinimized: false }), tool));
    },
  };
}

/** Makes the store of open tool windows. The App keeps one for the whole visit, across rebuilds. */
export function makeToolStore(): ToolStore {
  let open: readonly OpenTool[] = [];
  const listeners = makeListeners();
  function change(next: Change): void {
    open = next(open);
    listeners.tellAll();
  }
  return {
    read: () => open,
    subscribe: listeners.subscribe,
    open: (tool, options) => {
      change((now) => openTool(now, tool, options?.openedFrom));
    },
    bringToFront: (tool) => {
      change((now) => toFront(now, tool));
    },
    ...makeTrayActions(change),
    setUnsavedWork: (tool, hasUnsavedWork) => {
      change((now) => update(now, tool, { hasUnsavedWork }));
    },
    forgetBlock: (tool) => {
      change((now) => update(now, tool, { openedFrom: undefined }));
    },
    askToClose: (tool) => {
      change((now) => askToClose(now, tool));
    },
    answerClose: (tool, isYes) => {
      change((now) => answerClose(now, tool, isYes));
    },
    closeAllBut: (tools) => {
      change((now) => now.filter((shown) => tools.has(shown.tool)));
    },
    ...makeBlockShowing(),
    ...makePaletteShowing(),
    ...makeSettingsOpening(),
  };
}
