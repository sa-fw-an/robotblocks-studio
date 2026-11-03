import type { BlockId } from '@rbs/plugin-api';

/** One open tool window. There is one per tool, named by the tool's full name (09 §6.2). */
export type OpenTool = {
  tool: string;
  openedFrom: BlockId | undefined;
  hasUnsavedWork: boolean;
  // How many windows were open before it: its first place steps by this, so coming to the front never moves it.
  openBefore: number;
  // True while the window asks "close without making blocks?" (09 §6.2).
  isAskingToClose: boolean;
};

/** The open tool windows, the last one on top, and the ways to change them. Tools also ask it to show a block. */
export type ToolStore = {
  read: () => readonly OpenTool[];
  /** Calls `listener` after every change. Gives back a function that stops listening. */
  subscribe: (listener: () => void) => () => void;
  /** Opens a tool, or brings its open window to the front. */
  open: (tool: string, options?: { openedFrom?: BlockId }) => void;
  bringToFront: (tool: string) => void;
  setUnsavedWork: (tool: string, hasUnsavedWork: boolean) => void;
  /** Closes the window, or asks first while the tool has unsaved work. */
  askToClose: (tool: string) => void;
  /** The answer to that question: yes closes, no keeps the window open. */
  answerClose: (tool: string, isYes: boolean) => void;
  /** Closes every window whose tool is no longer on, as after a plugin is turned off (09 §14). */
  closeAllBut: (tools: ReadonlySet<string>) => void;
  /** Asks the window to show a block in the editor, for a plugin's `api.tools.showBlock` (09 §6.2). */
  showBlock: (block: BlockId) => void;
  /** Calls `listener` with each block a tool asks to show. Gives back a function that stops listening. */
  listenForShownBlocks: (listener: (block: BlockId) => void) => () => void;
};

type Change = (open: readonly OpenTool[]) => readonly OpenTool[];

function without(open: readonly OpenTool[], tool: string): OpenTool[] {
  return open.filter((shown) => shown.tool !== tool);
}

// The one clicked last is on top: it is drawn last (09 §6.2).
function toFront(open: readonly OpenTool[], tool: string): readonly OpenTool[] {
  const shown = open.find((candidate) => candidate.tool === tool);
  if (shown === undefined || open.at(-1) === shown) return open;
  return [...without(open, tool), shown];
}

function update(open: readonly OpenTool[], tool: string, fields: Partial<OpenTool>): OpenTool[] {
  return open.map((shown) => (shown.tool === tool ? { ...shown, ...fields } : shown));
}

function openTool(open: readonly OpenTool[], tool: string, openedFrom?: BlockId): OpenTool[] {
  const shown = open.find((candidate) => candidate.tool === tool);
  const openBefore = open.length;
  const fresh = { tool, openedFrom, hasUnsavedWork: false, openBefore, isAskingToClose: false };
  return [...without(open, tool), shown === undefined ? fresh : { ...shown, openedFrom }];
}

function askToClose(open: readonly OpenTool[], tool: string): readonly OpenTool[] {
  const shown = open.find((candidate) => candidate.tool === tool);
  if (shown?.hasUnsavedWork === true) return update(open, tool, { isAskingToClose: true });
  return without(open, tool);
}

// Tools ask to show a block; the window listens and shows it (09 §6.2).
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

/** Makes the store of open tool windows. The App keeps one for the whole visit, across rebuilds. */
export function makeToolStore(): ToolStore {
  let open: readonly OpenTool[] = [];
  const listeners = new Set<() => void>();
  function change(next: Change): void {
    open = next(open);
    for (const listener of listeners) listener();
  }
  return {
    read: () => open,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    open: (tool, options) => {
      change((now) => openTool(now, tool, options?.openedFrom));
    },
    bringToFront: (tool) => {
      change((now) => toFront(now, tool));
    },
    setUnsavedWork: (tool, hasUnsavedWork) => {
      change((now) => update(now, tool, { hasUnsavedWork }));
    },
    askToClose: (tool) => {
      change((now) => askToClose(now, tool));
    },
    answerClose: (tool, isYes) => {
      change((now) => (isYes ? without(now, tool) : update(now, tool, { isAskingToClose: false })));
    },
    closeAllBut: (tools) => {
      change((now) => now.filter((shown) => tools.has(shown.tool)));
    },
    ...makeBlockShowing(),
  };
}
