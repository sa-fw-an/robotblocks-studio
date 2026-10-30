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

function makeActions(setup: FrameSetup, look: FrameLook): HeaderActions {
  const { store, tool, memory, remember } = setup;
  return {
    toggleRolledUp: () => {
      look.setIsRolledUp(!look.isRolledUp);
    },
    toggleMaximized: () => {
      look.setIsMaximized(!look.isMaximized);
    },
    toggleDocked: () => {
      remember({ ...memory, isDocked: !memory.isDocked });
    },
    close: () => {
      store.askToClose(tool);
    },
  };
}

type FrameLook = {
  isRolledUp: boolean;
  setIsRolledUp: (isRolledUp: boolean) => void;
  isMaximized: boolean;
  setIsMaximized: (isMaximized: boolean) => void;
};

/** The state and handlers of one tool window: it takes focus, gives it back, moves, and answers its keys (09 §6.3). */
export function useToolFrame(setup: FrameSetup) {
  const [frame, setFrame] = useState<HTMLElement | null>(null);
  const [isRolledUp, setIsRolledUp] = useState(false);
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
    frame?.focus();
  }, [frame]);
  const look = { isRolledUp, setIsRolledUp, isMaximized, setIsMaximized };
  const actions = makeActions(setup, look);
  const isMovable = setup.mode === 'floating' && !isMaximized;

  function hearKey(event: KeyboardEvent): void {
    if (event.defaultPrevented) return;
    if (event.key === 'Escape') {
      // Escape closes this window only; it must not also stop the program (09 §7.1).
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

  return { setFrame, isRolledUp, isMaximized, isMovable, moves, actions, hearKey };
}
