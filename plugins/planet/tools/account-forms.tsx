import { useState } from 'react';
import type { ReactNode } from 'react';
import { DialogBox } from '@rbs/plugin-api';
import { changePassword, deleteAccount } from '../account-calls';
import { withoutAccount } from '../planet-memory';
import { SIGN_IN } from '../planet-request';
import type { Answer } from '../planet-request';
import { keepSession } from './account-tasks';
import { FormStatus } from './form-status';
import { PasswordBox, checkNewPassword } from './password-box';
import type { Dialog } from './planet-dialogs';
import type { Planet } from './use-planet';
import { callSignedIn, useSending } from './use-sending';

type FormProps = { planet: Planet; ask: (dialog: Dialog | null) => void };

type AccountFormProps<Value> = FormProps & {
  kind: 'changePassword' | 'deleteAccount';
  // The text keys of the title, what it does, and its button.
  words: { title: string; note: string; confirm: string };
  // The text key of what is still missing in the boxes, or null.
  missing: string | null;
  call: (token: string) => Promise<Answer<Value>>;
  // What to do once the server took it, after the form closed.
  take: (value: Value) => void;
  children: ReactNode;
};

// A form about the signed-in account. When the session ended meanwhile, it asks to sign in, then opens again.
function AccountForm<Value>(props: AccountFormProps<Value>): ReactNode {
  const { planet, ask, kind, words, missing } = props;
  const { api, state } = planet;
  const { problem, isSending, send, setProblem } = useSending();
  const callOrSignIn = async () => {
    const answer = await callSignedIn(planet, props.call);
    if (!answer.isOk && answer.problem === SIGN_IN) {
      ask(null);
      state.askToSignIn(() => {
        ask({ kind });
        return Promise.resolve('done.signedIn');
      });
    }
    return answer;
  };
  const take = (value: Value) => {
    ask(null);
    props.take(value);
  };
  const cancel = () => {
    ask(null);
  };
  const press = () => {
    if (missing === null) void send(callOrSignIn, take);
    else setProblem(missing);
  };
  return (
    <DialogBox
      role="dialog"
      title={api.text.find(words.title)}
      confirm={{ words: api.text.find(words.confirm), press }}
      cancel={{ words: api.text.find('trackDialog.cancel'), press: cancel }}
      isDestructive={kind === 'deleteAccount'}
    >
      <div className="planet-form">
        <p>{api.text.find(words.note)}</p>
        {props.children}
        <UsernameForManagers planet={planet} />
        <FormStatus api={api} problem={problem} isSending={isSending} />
      </div>
    </DialogBox>
  );
}

// Lets a password manager know whose password it is.
function UsernameForManagers({ planet }: { planet: Planet }): ReactNode {
  const username = planet.memory.account?.username ?? '';
  return <input type="text" autoComplete="username" value={username} readOnly hidden />;
}

/** Change password: asks for the one now, then a new one. Every other place signed in is signed out. */
export function ChangePasswordDialog({ planet, ask }: FormProps): ReactNode {
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const find = (key: string) => planet.api.text.find(`account.${key}`);
  return (
    <AccountForm
      planet={planet}
      ask={ask}
      kind="changePassword"
      words={{
        title: 'account.changePassword',
        note: 'account.changePasswordNote',
        confirm: 'account.setPassword',
      }}
      missing={password === '' ? 'problems.emptyBox' : checkNewPassword(newPassword)}
      call={(token) => changePassword(planet.server, { password, newPassword }, token)}
      take={(session) => {
        keepSession(planet.state, session);
        planet.say('done.passwordChanged');
      }}
    >
      <PasswordBox
        api={planet.api}
        label={find('passwordNow')}
        value={password}
        change={setPassword}
        kind="current-password"
      />
      <PasswordBox
        api={planet.api}
        label={find('newPassword')}
        value={newPassword}
        change={setNewPassword}
        kind="new-password"
      />
    </AccountForm>
  );
}

/** Delete account: says what goes with it, and asks for the password. */
export function DeleteAccountDialog({ planet, ask }: FormProps): ReactNode {
  const [password, setPassword] = useState('');
  return (
    <AccountForm
      planet={planet}
      ask={ask}
      kind="deleteAccount"
      words={{
        title: 'account.delete',
        note: 'account.deleteNote',
        confirm: 'account.delete',
      }}
      missing={password === '' ? 'problems.emptyBox' : null}
      call={(token) => deleteAccount(planet.server, password, token)}
      take={() => {
        planet.state.remember(withoutAccount);
        planet.say('done.accountDeleted');
      }}
    >
      <PasswordBox
        api={planet.api}
        label={planet.api.text.find('account.password')}
        value={password}
        change={setPassword}
        kind="current-password"
      />
    </AccountForm>
  );
}
