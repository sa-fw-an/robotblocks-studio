import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { PasswordBox } from './password-box';
import { TextBox } from './text-box';

/** The three things the sign-in dialog does. */
export type SignInStep = 'signIn' | 'signUp' | 'recover';

/** What is typed in the sign-in dialog. It stays when the person goes from one step to another. */
export type Typed = { username: string; password: string; recoveryCode: string };

type FieldsProps = {
  api: PluginApi;
  step: SignInStep;
  typed: Typed;
  change: (typed: Typed) => void;
};

const MOST_USERNAME_CHARS = 20;
// A code is six groups of four; spaces and dashes typed with it do not matter.
const MOST_CODE_CHARS = 60;

function CodeBox({ api, typed, change }: Omit<FieldsProps, 'step'>): ReactNode {
  return (
    <TextBox
      label={api.text.find('recoveryCode.label')}
      value={typed.recoveryCode}
      change={(recoveryCode) => {
        change({ ...typed, recoveryCode });
      }}
      mostChars={MOST_CODE_CHARS}
      autoComplete="off"
      isRequired
      isFirst
    />
  );
}

/** The boxes of one step: the username and password, and the recovery code when the password is forgotten. */
export function SignInFields({ api, step, typed, change }: FieldsProps): ReactNode {
  const find = (key: string) => api.text.find(`account.${key}`);
  const isNew = step !== 'signIn';
  return (
    <>
      <TextBox
        label={find('username')}
        value={typed.username}
        change={(username) => {
          change({ ...typed, username });
        }}
        mostChars={MOST_USERNAME_CHARS}
        hint={step === 'signUp' ? find('usernameHint') : undefined}
        autoComplete="username"
        isRequired
      />
      {step === 'recover' && <CodeBox api={api} typed={typed} change={change} />}
      <PasswordBox
        key={isNew ? 'new' : 'current'}
        api={api}
        label={find(step === 'recover' ? 'newPassword' : 'password')}
        value={typed.password}
        change={(password) => {
          change({ ...typed, password });
        }}
        kind={isNew ? 'new-password' : 'current-password'}
      />
    </>
  );
}
