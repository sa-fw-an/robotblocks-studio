import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { ChatState } from './use-ask';

type UnansweredCardProps = {
  api: PluginApi;
  state: ChatState;
  // True while the server can't be asked, so trying again can't work yet.
  isOff: boolean;
  canEdit: boolean;
  onTryAgain: () => void;
  onEdit: () => void;
};

/** Under a message that got no answer: why, with Try again when that can help, and Edit the message.
 * Nothing while the chat has no such message. */
export function UnansweredCard(props: UnansweredCardProps): ReactNode {
  const { api, state } = props;
  if (state.kind !== 'stopped' && state.kind !== 'failed') return null;
  const isStopped = state.kind === 'stopped';
  return (
    <li className="ai-message ai-unanswered">
      <p className={isStopped ? undefined : 'ai-problem'}>
        {isStopped ? api.text.find('chat.stopped') : state.words}
      </p>
      <div className="ai-made-row">
        {(isStopped || state.canTryAgain) && (
          // Stop goes away once pressed, so the focus moves here, not off the page.
          <button
            type="button"
            autoFocus={isStopped}
            disabled={props.isOff}
            onClick={props.onTryAgain}
          >
            {api.text.find('chat.tryAgain')}
          </button>
        )}
        {props.canEdit && (
          <button type="button" className="ai-quiet" onClick={props.onEdit}>
            {api.text.find('chat.edit')}
          </button>
        )}
      </div>
    </li>
  );
}
