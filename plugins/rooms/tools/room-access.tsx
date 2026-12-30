import { useState } from 'react';
import type { ReactNode } from 'react';
import { changeAccess } from '../host-actions';
import type { Access } from '../read-people';
import type { RoomState } from '../room-state';
import { AccessChoice, PasswordBox, isLongEnough } from './access-choice';

type NewPasswordProps = { state: RoomState; whenSet: () => void };

function NewPassword({ state, whenSet }: NewPasswordProps): ReactNode {
  const { api } = state;
  const [password, setPassword] = useState('');
  const save = async () => {
    if (!(await changeAccess(state, 'password', password))) return;
    api.announce('passwordSet');
    whenSet();
  };
  return (
    <form
      className="rbs-tool-form rooms-password"
      onSubmit={(event) => {
        event.preventDefault();
        if (isLongEnough(password)) void save();
      }}
    >
      <PasswordBox label={api.text.find('newPassword')} {...{ password, setPassword }} />
      <button type="submit" disabled={!isLongEnough(password)}>
        {api.text.find('setPassword')}
      </button>
    </form>
  );
}

type RoomAccessProps = { state: RoomState; access: Access; isHost: boolean };

/** Who can join the room: the host changes it, the others read it. */
export function RoomAccess({ state, access, isHost }: RoomAccessProps): ReactNode {
  const { api } = state;
  // A password room needs its password first, so until then the choice is only shown.
  const [isTyping, setIsTyping] = useState(false);
  if (!isHost) {
    return (
      <div className="rbs-tool-section">
        <h3 className="rbs-tool-heading">{api.text.find('access.title')}</h3>
        <p>{api.text.find(access === 'ask' ? 'access.host' : `access.${access}`)}</p>
      </div>
    );
  }
  return (
    <>
      <AccessChoice
        api={api}
        chosen={isTyping ? 'password' : access}
        onChoose={(chosen) => {
          setIsTyping(chosen === 'password');
          if (chosen !== 'password' && chosen !== access) void changeAccess(state, chosen);
        }}
      />
      {isTyping && access === 'open' && <p>{api.text.find('stillOpen')}</p>}
      {isTyping && (
        <NewPassword
          state={state}
          whenSet={() => {
            setIsTyping(false);
          }}
        />
      )}
    </>
  );
}
