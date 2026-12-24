import { useEffect, useState } from 'react';
import type { KeyboardEvent } from 'react';
import type { ToolWindowMode } from '@rbs/plugin-api';
import { useFocusReturn } from '@rbs/plugin-api';
import type { HeaderActions } from './ToolHeader';
import type { ToolMemory, ToolPlace } from './tool-place';
import type { ToolStore } from './tool-store';
import { trapTab } from './trap-tab';
import { useToolMoves } from './use-tool-moves';

/** What the frame needs to know to move, size and close its window. */
export type FrameSetup = {
  store: ToolStore;
  tool: string;
  mode: ToolWindowMode;
  memory: ToolMemory;
  place: ToolPlace;
  smallest: { width: number; height: number };
  hasUnsavedWork: boolean;
  remember: (memory: ToolMemory) => void;
};

function isMaximizeKey(event: KeyboardEvent): boolean {
  return (event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'm';
}

// `rbs-tool-play` is on the Play and Stop buttons of a tool's action bar.
function pressPlayButton(frame: HTMLElement | null): void {
  frame?.querySelector<HTMLButtonElement>('.rbs-tool-play:not(:disabled)')?.click();
}

function isToolPlayKey(event: KeyboardEvent): boolean {
  return event.key === 'Enter' && event.altKey && !event.ctrlKey && !event.metaKey;
}

/** Gives a tool's window the focus, or the tool's own view when it hears keys, marked with `data-tool-keys`. */
export function focusTool(frame: HTMLElement): void {
  (frame.querySelector<HTMLElement>('[data-tool-keys]') ?? frame).focus();
}

// The tool is drawn fresh in its new space, so work that only its view held would go. Then the window asks first.
function useDocking({ store, tool, memory, mode, remember, hasUnsavedWork }: FrameSetup) {
  const [isAsking, setIsAsking] = useState(false);
  function move(): void {
    store.setUnsavedWork(tool, false);
    remember({ ...memory, isDocked: mode !== 'docked' });
  }
  return {
    isAsking,
    toggle: () => {
      if (hasUnsavedWork) setIsAsking(true);
      else move();
    },
    answer: (isYes: boolean) => {
      setIsAsking(false);
      if (isYes) move();
    },
  };
}

function makeActions(setup: FrameSetup, look: FrameLook, toggleDocked: () => void): HeaderActions {
  const { store, tool } = setup;
  return {
    minimize: () => {
      store.minimize(tool);
    },
    toggleMaximized: () => {
      look.setIsMaximized(!look.isMaximized);
    },
    toggleDocked,
    close: () => {
      store.askToClose(tool);
    },
  };
}

type FrameLook = {
  isMaximized: boolean;
  setIsMaximized: (isMaximized: boolean) => void;
};

// A dialog box is drawn on the page, but React also gives its keys to the tool it opened from.
function isFromDialogBox({ target, currentTarget }: KeyboardEvent): boolean {
  return target instanceof Node && !currentTarget.contains(target);
}

/** The state and handlers of one tool window: it takes focus, gives it back, moves, and answers its keys. */
export function useToolFrame(setup: FrameSetup) {
  const [frame, setFrame] = useState<HTMLElement | null>(null);
  const [isMaximized, setIsMaximized] = useState(false);
  const docking = useDocking(setup);
  const moves = useToolMoves({
    frame,
    place: setup.place,
    smallest: setup.smallest,
    remember: (place) => {
      setup.remember({ ...setup.memory, place });
    },
  });
  useFocusReturn();
  useEffect(() => {
    if (frame !== null) focusTool(frame);
  }, [frame]);
  const actions = makeActions(setup, { isMaximized, setIsMaximized }, docking.toggle);
  const isMovable = setup.mode === 'floating' && !isMaximized;

  function hearKey(event: KeyboardEvent): void {
    if (event.defaultPrevented || isFromDialogBox(event)) return;
    if (event.key === 'Escape') {
      // Escape closes this window only; it must not also stop the program.
      event.preventDefault();
      actions.close();
    } else if (isMaximizeKey(event)) {
      event.preventDefault();
      actions.toggleMaximized();
    } else if (setup.mode === 'sheet' && frame !== null) {
      trapTab(event, frame);
    } else if (isMovable) {
      moves.moveByKey(event);
    }
  }

  // Heard on the way down, so a button or a cell that has focus doesn't also take Enter as its own press.
  function hearPlayKey(event: KeyboardEvent): void {
    if (!isToolPlayKey(event) || isFromDialogBox(event)) return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) pressPlayButton(frame);
  }

  return { docking, setFrame, isMaximized, isMovable, moves, actions, hearKey, hearPlayKey };
}
