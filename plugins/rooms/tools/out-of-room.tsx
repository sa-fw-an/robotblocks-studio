import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import { ToolActions, ToolStatusLine } from '@rbs/plugin-api';
import type { Access } from '../read-people';
import { readName } from '../remembered';
import { joinRoom, makeRoom } from '../room-actions';
import { show } from '../room-state';
import type { RoomShown, RoomState } from '../room-state';
import { AccessChoice, PasswordBox, isLongEnough } from './access-choice';

// The server's own limit.
const LONGEST_NAME = 40;

type Out = Extract<RoomShown, { kind: 'out' }>;

// What the person has filled in.
type Filled = { name: string; access: Access; password: string };

// What the chosen kind of room means, at the foot of the tool.
const ACCESS_HINTS: Record<Access, string> = {
  open: 'privacy',
  password: 'passwordHint',
  ask: 'askHint',
};

// The line at the foot: what is going on, else a problem, else who can join.
function statusKey({ isBusy, problem, invitedTo, needsPassword }: Out, access: Access): string {
  if (isBusy === true) return 'busy';
  if (problem !== undefined) return problem;
  if (needsPassword === true) return 'passwordNeeded';
  return invitedTo === undefined ? ACCESS_HINTS[access] : 'joinHint';
}

function canEnter({ invitedTo, needsPassword }: Out, { name, access, password }: Filled): boolean {
  if (name.trim() === '') return false;
  if (invitedTo !== undefined) return needsPassword !== true || password !== '';
  return access !== 'password' || isLongEnough(password);
}

function enterRoom(state: RoomState, shown: Out, { name, access, password }: Filled): void {
  const { invitedTo, needsPassword, pass } = shown;
  if (invitedTo === undefined) {
    const entry = access === 'password' ? { access, password } : { access };
    void makeRoom(state, name.trim(), entry);
  } else {
    void joinRoom(state, invitedTo, name.trim(), needsPassword === true ? { password } : { pass });
  }
}

function NameBox({
  label,
  name,
  setName,
}: {
  label: string;
  name: string;
  setName: (name: string) => void;
}): ReactNode {
  const nameId = useId();
  return (
    <label className="rbs-tool-field" htmlFor={nameId}>
      {label}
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
  );
}

type FormProps = {
  state: RoomState;
  shown: Out;
  filled: Filled;
  fill: (part: Partial<Filled>) => void;
  enter: () => void;
};

// Who can join a new room, or the password of the one that needs it.
function EntryFields({ state, shown, filled, fill }: Omit<FormProps, 'enter'>): ReactNode {
  const { api } = state;
  const isMaking = shown.invitedTo === undefined;
  const hasPassword = isMaking ? filled.access === 'password' : shown.needsPassword === true;
  return (
    <>
      {isMaking && (
        <AccessChoice
          api={api}
          chosen={filled.access}
          onChoose={(access) => {
            fill({ access });
          }}
        />
      )}
      {hasPassword && (
        <PasswordBox
          label={api.text.find(isMaking ? 'newPassword' : 'password')}
          password={filled.password}
          setPassword={(password) => {
            fill({ password });
          }}
          isHidden={!isMaking}
        />
      )}
    </>
  );
}

/** The boxes to fill in: a name, and who can join a new room or the password of the one that needs it. */
function RoomForm({ state, shown, filled, fill, enter }: FormProps): ReactNode {
  const find = (key: string) => state.api.text.find(key);
  const isMaking = shown.invitedTo === undefined;
  return (
    <form
      className="rbs-tool-recipe-body rooms-form"
      onSubmit={(event) => {
        event.preventDefault();
        enter();
      }}
    >
      <p>{find(isMaking ? 'about' : 'invited')}</p>
      <NameBox
        label={find('nameLabel')}
        name={filled.name}
        setName={(name) => {
          fill({ name });
        }}
      />
      <EntryFields {...{ state, shown, filled, fill }} />
      {/* Enter in a box presses the first submit button, and a form with two boxes needs one. */}
      <button type="submit" hidden />
    </form>
  );
}

/** Not in a room: makes one, or joins the one a link invited to. */
export function OutOfRoom({ state, shown }: { state: RoomState; shown: Out }): ReactNode {
  const { api } = state;
  const [filled, setFilled] = useState<Filled>({ name: readName(), access: 'open', password: '' });
  const isReady = canEnter(shown, filled);
  const enter = () => {
    // The button stays usable while a room opens, so it keeps the keyboard focus. Pressing it again does nothing.
    if (isReady && shown.isBusy !== true) enterRoom(state, shown, filled);
  };
  const isInvited = shown.invitedTo !== undefined;
  const label = api.text.find(isInvited ? 'join' : 'make');
  const putAway = () => {
    show(state, { kind: 'out' });
  };
  return (
    <>
      <ToolActions
        main={{ name: 'enter', label, icon: 'addPerson', act: enter, isDisabled: !isReady }}
        others={
          isInvited && shown.isBusy !== true
            ? [{ name: 'putAway', label: api.text.find('notNow'), act: putAway }]
            : []
        }
      />
      <RoomForm
        {...{ state, shown, filled, enter }}
        fill={(part) => {
          setFilled({ ...filled, ...part });
        }}
      />
      <ToolStatusLine
        words={api.text.find(statusKey(shown, filled.access))}
        isProblem={shown.problem !== undefined}
      />
    </>
  );
}
