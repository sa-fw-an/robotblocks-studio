import { useState } from 'react';
import type { ReactNode } from 'react';
import { DialogBox } from '@rbs/plugin-api';
import { answerAsker, removePerson } from '../host-actions';
import type { Member } from '../read-people';
import type { RoomShown, RoomState } from '../room-state';
import type { ShownAsker } from '../tell-apart';

type RowButtonProps = { label: string; name: string; isDanger?: boolean; act: () => void };

// Many rows have the same button, so a screen reader hears whose it is too.
function RowButton({ label, name, isDanger = false, act }: RowButtonProps): ReactNode {
  return (
    <button
      type="button"
      className={isDanger ? 'rbs-tool-danger' : 'rbs-tool-quiet'}
      aria-label={`${label}: ${name}`}
      onClick={act}
    >
      {label}
    </button>
  );
}

/** Everyone who waits to come in, for the host to answer. */
export function AskerList({ state, askers }: { state: RoomState; askers: readonly ShownAsker[] }) {
  const find = (key: string) => state.api.text.find(key);
  if (askers.length === 0) return null;
  return (
    <section className="rbs-tool-section">
      <h3 className="rbs-tool-heading">{find('askers')}</h3>
      <ul className="rooms-people" aria-label={find('askers')}>
        {askers.map(({ waiting, label }) => (
          <li key={waiting} className="rooms-person" data-waiting={waiting}>
            <span className="rooms-name">{label}</span>
            <RowButton
              label={find('turnAway')}
              name={label}
              act={() => void answerAsker(state, waiting, false)}
            />
            <button
              type="button"
              aria-label={`${find('letIn')}: ${label}`}
              onClick={() => void answerAsker(state, waiting, true)}
            >
              {find('letIn')}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

type In = Extract<RoomShown, { kind: 'in' }>;
type PersonRowProps = { state: RoomState; shown: In; person: Member; askToRemove: () => void };

// One person, with a button to the block they selected or changed last while it is still in the project.
function PersonRow({ state, shown, person, askToRemove }: PersonRowProps): ReactNode {
  const { api } = state;
  const { member, name, color } = person;
  const isMe = member === shown.me;
  const block = shown.blocks[member];
  const isThere = block !== undefined && api.program.read().blocks[block] !== undefined;
  const marks = [isMe && 'you', member === shown.host && 'host'].filter((key) => key !== false);
  return (
    <li className="rooms-person">
      <span
        className="rooms-color"
        style={{ background: `var(--ui-person-${String(color)})` }}
        aria-hidden="true"
      />
      <span className="rooms-name">
        {name}
        {marks.map((key) => (
          <span key={key} className="rooms-mark">
            {api.text.find(key)}
          </span>
        ))}
      </span>
      {!isMe && isThere && (
        <RowButton
          label={api.text.find('showBlock')}
          name={name}
          act={() => {
            api.tools.showBlock(block);
          }}
        />
      )}
      {!isMe && shown.host === shown.me && (
        <RowButton label={api.text.find('remove')} name={name} isDanger act={askToRemove} />
      )}
    </li>
  );
}

type RemoveDialogProps = { state: RoomState; person: Member; close: () => void };

function RemoveDialog({ state, person, close }: RemoveDialogProps): ReactNode {
  const find = (key: string) => state.api.text.find(key).replace('{name}', () => person.name);
  const remove = () => {
    close();
    void removePerson(state, person.member);
  };
  return (
    <DialogBox
      role="alertdialog"
      title={find('removeTitle')}
      confirm={{ words: find('remove'), press: remove }}
      cancel={{ words: find('cancel'), press: close }}
      isDestructive
    >
      <p>{find('removeQuestion')}</p>
    </DialogBox>
  );
}

/** Who is in the room. The host can take the others out, after a question. */
export function PeopleList({ state, shown }: { state: RoomState; shown: In }): ReactNode {
  const [asked, setAsked] = useState('');
  const label = state.api.text.find('people');
  // Someone who left while the question was open needs no removing.
  const toRemove = shown.members.find(({ member }) => member === asked);
  return (
    <section className="rbs-tool-section">
      <h3 className="rbs-tool-heading">{label}</h3>
      <ul className="rooms-people" aria-label={label}>
        {shown.members.map((person) => (
          <PersonRow
            key={person.member}
            {...{ state, shown, person }}
            askToRemove={() => {
              setAsked(person.member);
            }}
          />
        ))}
      </ul>
      {toRemove !== undefined && (
        <RemoveDialog
          state={state}
          person={toRemove}
          close={() => {
            setAsked('');
          }}
        />
      )}
    </section>
  );
}
