import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { IconName } from '@rbs/plugin-api';

/** One button: its words, what pressing it does, and how it looks, like `is-primary` or `is-quiet is-danger`. */
export type Action = {
  words: string;
  act: () => void;
  look?: string;
  icon?: IconName;
  // A fuller name for a screen reader, like "Go back to version 3", when the words alone are short.
  label?: string;
  // Done already, like a project reported from this browser.
  isDisabled?: boolean;
};

type ActionButtonsProps = {
  // Names the group, like the project's title, so a screen reader says which project each button is for.
  // Left out inside a group that is named already.
  label?: string;
  actions: readonly Action[];
  // While a task runs, the buttons wait.
  isBusy: boolean;
  className: string;
};

/** A row of Planet buttons for one project or version, like Open, Remix and Report. */
export function ActionButtons({
  label,
  actions,
  isBusy,
  className,
}: ActionButtonsProps): ReactNode {
  return (
    <div className={className} role={label === undefined ? undefined : 'group'} aria-label={label}>
      {actions.map((action) => (
        <button
          key={action.words}
          type="button"
          className={`planet-button ${action.look ?? ''}`.trim()}
          aria-label={action.label}
          disabled={isBusy || action.isDisabled === true}
          onClick={action.act}
        >
          {action.icon !== undefined && <Icon name={action.icon} />}
          {action.words}
        </button>
      ))}
    </div>
  );
}
