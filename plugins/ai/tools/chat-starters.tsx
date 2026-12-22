import type { ReactNode } from 'react';
import { useId } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { ToolAction } from '@rbs/plugin-api';

type ChatStartersProps = {
  title: string;
  starters: readonly ToolAction[];
  isOff: boolean;
  onStart: () => void;
};

/** What fills an empty chat: a short list of things to ask, each sent with one press. */
export function ChatStarters({ title, starters, isOff, onStart }: ChatStartersProps): ReactNode {
  const titleId = useId();
  return (
    <div className="ai-starters" role="group" aria-labelledby={titleId}>
      <Icon name="chat" />
      <h3 id={titleId}>{title}</h3>
      {starters.map((starter) => (
        <button
          key={starter.name}
          type="button"
          disabled={isOff}
          onClick={() => {
            onStart();
            starter.act();
          }}
        >
          {starter.label}
        </button>
      ))}
    </div>
  );
}
