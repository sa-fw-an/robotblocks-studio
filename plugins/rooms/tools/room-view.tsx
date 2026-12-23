import '../rooms.css';
import { useId, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { ToolActions, ToolStatusLine } from '@rbs/plugin-api';
import type { ToolActionsProps, ToolProps } from '@rbs/plugin-api';
import { readName } from '../remembered';
import { joinRoom, leaveRoom, makeRoom } from '../room-actions';
import { findRoomState } from '../room-state';
import type { RoomShown, RoomState } from '../room-state';
import { InRoom, useCopyLink } from './in-room';

// The server's own limit.
const LONGEST_NAME = 40;

type Out = Extract<RoomShown, { kind: 'out' }>;

type OutProps = {
  state: RoomState;
  shown: Out;
  name: string;
  setName: (name: string) => void;
  enter: () => void;
};

// The line at the foot: what is going on, else a problem, else who can join.
function statusKey({ isBusy, problem }: Out): string {
  if (isBusy === true) return 'busy';
  return problem ?? 'privacy';
}

/** Not in a room: asks for a name. The action bar makes a room, or joins the one a link invited to. */
function OutOfRoom({ state, shown, name, setName, enter }: OutProps): ReactNode {
  const find = (key: string) => state.api.text.find(key);
  const nameId = useId();
  const { invitedTo, problem } = shown;
  return (
    <>
      <form
        className="rbs-tool-recipe-body rooms-form"
        onSubmit={(event) => {
          event.preventDefault();
          enter();
        }}
      >
        <p>{find(invitedTo === undefined ? 'about' : 'invited')}</p>
        <label className="rbs-tool-field" htmlFor={nameId}>
          {find('nameLabel')}
          <input
            id={nameId}
            value={name}
            maxLength={LONGEST_NAME}
            autoComplete="nickname"
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
        </label>
      </form>
      <ToolStatusLine words={find(statusKey(shown))} isProblem={problem !== undefined} />
    </>
  );
}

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

function makeEnter(state: RoomState, shown: RoomShown, typed: string): () => void {
  return () => {
    // The button stays usable while a room opens, so it keeps the keyboard focus. Pressing it again does nothing.
    if (shown.kind !== 'out' || shown.isBusy === true || typed === '') return;
    const { invitedTo } = shown;
    void (invitedTo === undefined ? makeRoom(state, typed) : joinRoom(state, invitedTo, typed));
  };
}

/** The Live room tool: make or join a room, then see who is in it and share its link. */
export function RoomView({ api }: ToolProps): ReactNode {
  const state = findRoomState(api);
  const shown = useShown(state);
  const [name, setName] = useState(readName);
  const copy = useCopyLink(api, shown);
  const enter = makeEnter(state, shown, name.trim());
  const isOut = shown.kind === 'out';
  const enterLabel = isOut && shown.invitedTo !== undefined ? 'join' : 'make';
  const leave = () => {
    leaveRoom(state);
  };
  const actions: ToolActionsProps = isOut
    ? {
        main: {
          name: 'enter',
          label: api.text.find(enterLabel),
          icon: 'addPerson',
          act: enter,
          isDisabled: name.trim() === '',
        },
      }
    : { main: copy, others: [{ name: 'leave', label: api.text.find('leave'), act: leave }] };
  return (
    <div className="rbs-tool-recipe">
      <ToolActions {...actions} />
      {isOut ? (
        <OutOfRoom {...{ state, shown, name, setName, enter }} />
      ) : (
        <InRoom state={state} shown={shown} />
      )}
    </div>
  );
}
