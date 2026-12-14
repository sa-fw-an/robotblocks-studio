import type { ReactNode } from 'react';

/** One button: its words and what pressing it does. */
export type Action = { words: string; act: () => void };

type ActionButtonsProps = {
  // Names the group, like the project's title, so a screen reader says which project each button is for.
  label: string;
  actions: readonly Action[];
  // While a task runs, the buttons wait.
  isBusy: boolean;
};

/** A row of buttons for one project, like Open, Remix and Report. */
export function ActionButtons({ label, actions, isBusy }: ActionButtonsProps): ReactNode {
  return (
    <div className="rbs-tool-row" role="group" aria-label={label}>
      {actions.map((action) => (
        <button key={action.words} type="button" disabled={isBusy} onClick={action.act}>
          {action.words}
        </button>
      ))}
    </div>
  );
}
