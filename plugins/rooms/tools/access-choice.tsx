import type { ReactNode } from 'react';
import { ToolChoices } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { Access } from '../read-people';

const ACCESS_KINDS: readonly Access[] = ['open', 'password', 'ask'];
// The server's own limits.
const FEWEST_PASSWORD_LETTERS = 6;
const MOST_PASSWORD_LETTERS = 64;

export function isLongEnough(password: string): boolean {
  return password.length >= FEWEST_PASSWORD_LETTERS;
}

type AccessChoiceProps = { api: PluginApi; chosen: Access; onChoose: (access: Access) => void };

/** The three kinds of room to pick from: open, with a password, or the host lets people in. */
export function AccessChoice({ api, chosen, onChoose }: AccessChoiceProps): ReactNode {
  const label = api.text.find('access.title');
  return (
    <div className="rbs-tool-section">
      <h3 className="rbs-tool-heading">{label}</h3>
      <ToolChoices
        label={label}
        choices={ACCESS_KINDS.map((kind) => ({
          value: kind,
          label: api.text.find(`access.${kind}`),
        }))}
        chosen={chosen}
        onChoose={(value) => {
          const access = ACCESS_KINDS.find((kind) => kind === value);
          if (access !== undefined) onChoose(access);
        }}
      />
    </div>
  );
}

type PasswordBoxProps = {
  label: string;
  password: string;
  setPassword: (password: string) => void;
  // The host reads the new password to tell the others; someone who joins may have people looking on.
  isHidden?: boolean;
};

/** A box for a room's password. It takes the focus, since it shows only when a password is asked for. */
export function PasswordBox({
  label,
  password,
  setPassword,
  isHidden = false,
}: PasswordBoxProps): ReactNode {
  return (
    <label className="rbs-tool-field">
      {label}
      <input
        type={isHidden ? 'password' : 'text'}
        value={password}
        maxLength={MOST_PASSWORD_LETTERS}
        autoComplete="off"
        autoFocus
        onChange={(event) => {
          setPassword(event.target.value);
        }}
      />
    </label>
  );
}
