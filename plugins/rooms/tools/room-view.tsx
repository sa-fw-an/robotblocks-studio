import '../rooms.css';
import { useId, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { Icon, ToolStatusLine } from '@rbs/plugin-api';
import type { ToolProps } from '@rbs/plugin-api';
import { readName } from '../remembered';
import { joinRoom, makeRoom } from '../room-actions';
import { findRoomState } from '../room-state';
import type { RoomShown, RoomState } from '../room-state';
import { InRoom } from './in-room';

// The server's own limit.
const LONGEST_NAME = 40;

type OutProps = { state: RoomState; shown: Extract<RoomShown, { kind: 'out' }> };

/** Not in a room: asks for a name, then makes a room, or joins the one a link invited to. */
function OutOfRoom({ state, shown }: OutProps): ReactNode {
  const find = (key: string) => state.api.text.find(key);
  const [name, setName] = useState(readName);
  const nameId = useId();
  const { invitedTo, problem } = shown;
  const enter = () => {
    const typed = name.trim();
    void (invitedTo === undefined ? makeRoom(state, typed) : joinRoom(state, invitedTo, typed));
  };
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
        <button type="submit" className="rbs-tool-main" disabled={name.trim() === ''}>
          <Icon name="addPerson" />
          {find(invitedTo === undefined ? 'make' : 'join')}
        </button>
      </form>
      <ToolStatusLine words={find(problem ?? 'privacy')} isProblem={problem !== undefined} />
    </>
  );
}

/** The Live room tool: make or join a room, then see who is in it and share its link. */
export function RoomView({ api }: ToolProps): ReactNode {
  const state = findRoomState(api);
  const shown = useSyncExternalStore(
    (listener) => {
      state.listeners.add(listener);
      return () => {
        state.listeners.delete(listener);
      };
    },
    () => state.shown,
  );
  return (
    <div className="rbs-tool-recipe">
      {shown.kind === 'out' && <OutOfRoom state={state} shown={shown} />}
      {shown.kind === 'busy' && <ToolStatusLine words={api.text.find('busy')} />}
      {shown.kind === 'in' && <InRoom state={state} shown={shown} />}
    </div>
  );
}
