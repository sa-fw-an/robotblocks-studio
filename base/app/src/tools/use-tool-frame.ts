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

function makeActions(setup: FrameSetup, look: FrameLook): HeaderActions {
  const { store, tool, memory, remember } = setup;
  return {
    minimize: () => {
      store.minimize(tool);
    },
    toggleMaximized: () => {
      look.setIsMaximized(!look.isMaximized);
    },
    toggleDocked: () => {
      remember({ ...memory, isDocked: setup.mode !== 'docked' });
    },
    close: () => {
      store.askToClose(tool);
    },
  };
}

type FrameLook = {
  isMaximized: boolean;
  setIsMaximized: (isMaximized: boolean) => void;
};

/** The state and handlers of one tool window: it takes focus, gives it back, moves, and answers its keys. */
export function useToolFrame(setup: FrameSetup) {
  const [frame, setFrame] = useState<HTMLElement | null>(null);
  const [isMaximized, setIsMaximized] = useState(false);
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
  const look = { isMaximized, setIsMaximized };
  const actions = makeActions(setup, look);
  const isMovable = setup.mode === 'floating' && !isMaximized;

  function hearKey(event: KeyboardEvent): void {
    if (event.defaultPrevented) return;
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
    if (!isToolPlayKey(event)) return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) pressPlayButton(frame);
  }

  return { setFrame, isMaximized, isMovable, moves, actions, hearKey, hearPlayKey };
}
