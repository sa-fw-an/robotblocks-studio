import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import { IconButton } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';

type PasswordBoxProps = {
  api: PluginApi;
  label: string;
  value: string;
  change: (value: string) => void;
  // A new password is held to the rules, and a password manager may offer one; the current one it fills in.
  kind: 'new-password' | 'current-password';
};

// What the server takes. It checks again, and says no to the ones people guess first.
const LEAST_PASSWORD_CHARS = 8;
const MOST_PASSWORD_CHARS = 200;

/** The text key of what is wrong with a new password, or null. */
export function checkNewPassword(password: string): string | null {
  if (password === '') return 'problems.emptyBox';
  return password.length < LEAST_PASSWORD_CHARS ? 'problems.shortPassword' : null;
}

/** A box for a password, hidden until the person presses the eye to see what they typed. */
export function PasswordBox({ api, label, value, change, kind }: PasswordBoxProps): ReactNode {
  const id = useId();
  const [isShown, setIsShown] = useState(false);
  const isNew = kind === 'new-password';
  return (
    <div className="planet-field">
      <label htmlFor={id}>{label}</label>
      <div className="planet-password">
        <input
          id={id}
          type={isShown ? 'text' : 'password'}
          value={value}
          autoComplete={kind}
          autoCapitalize="none"
          spellCheck={false}
          required
          minLength={isNew ? LEAST_PASSWORD_CHARS : undefined}
          maxLength={MOST_PASSWORD_CHARS}
          aria-describedby={isNew ? `${id}-hint` : undefined}
          onChange={(event) => {
            change(event.target.value);
          }}
        />
        <IconButton
          icon={isShown ? 'eyeOff' : 'eye'}
          label={api.text.find(isShown ? 'account.hidePassword' : 'account.showPassword')}
          onClick={() => {
            setIsShown(!isShown);
          }}
        />
      </div>
      {isNew && (
        <p id={`${id}-hint`} className="planet-hint">
          {api.text.find('account.passwordHint')}
        </p>
      )}
    </div>
  );
}
