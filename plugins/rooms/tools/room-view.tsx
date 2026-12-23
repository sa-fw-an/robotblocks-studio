import '../rooms.css';
import { useCallback, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { ToolProps } from '@rbs/plugin-api';
import { findRoomState } from '../room-state';
import type { RoomShown, RoomState } from '../room-state';
import { InRoom } from './in-room';
import { OutOfRoom } from './out-of-room';
import { WaitingView } from './waiting-view';

function useShown(state: RoomState): RoomShown {
  return useSyncExternalStore(
    (listener) => {
      state.listeners.add(listener);
      return () => {
        state.listeners.delete(listener);
      };
    },
    () => state.shown,
  );
}

/** The Live room tool: make or join a room, then see who is in it, share its link and say who can join. */
export function RoomView({ api }: ToolProps): ReactNode {
  const state = findRoomState(api);
  const shown = useShown(state);
  const setView = useCallback(
    (view: HTMLElement | null) => {
      state.view = view ?? undefined;
    },
    [state],
  );
  return (
    <div className="rbs-tool-recipe" ref={setView}>
      {shown.kind === 'out' && <OutOfRoom state={state} shown={shown} />}
      {shown.kind === 'waiting' && <WaitingView state={state} />}
      {shown.kind === 'in' && <InRoom state={state} shown={shown} />}
    </div>
  );
}
