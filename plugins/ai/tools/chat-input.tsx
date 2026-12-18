import type { KeyboardEvent, ReactNode } from 'react';
import { useId } from 'react';
import { Icon } from '@rbs/plugin-api';

// The server takes a learner's message of up to 2000 characters.
const MOST_MESSAGE_CHARACTERS = 2_000;

type ChatInputProps = {
  label: string;
  example: string;
  sendWords: string;
  draft: string;
  isOff: boolean;
  onDraft: (text: string) => void;
  onSend: (text: string) => void;
};

function SendButton({ label, canSend }: { label: string; canSend: boolean }): ReactNode {
  return (
    <button type="submit" className="rbs-tool-main ai-send" aria-label={label} disabled={!canSend}>
      <Icon name="send" />
    </button>
  );
}

/** The box at the bottom of a chat and its Send button, which shows only an arrow. Enter sends; Shift+Enter starts a new line.
 * A blank box sends nothing. */
export function ChatInput(props: ChatInputProps): ReactNode {
  const inputId = useId();
  const canSend = !props.isOff && props.draft.trim() !== '';
  const sendNow = () => {
    if (canSend) props.onSend(props.draft.trim());
  };
  const sendOnEnter = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // While an input method builds a word, like Japanese or Chinese, Enter picks the word instead.
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    sendNow();
  };
  return (
    <form
      className="ai-chat-input"
      onSubmit={(event) => {
        event.preventDefault();
        sendNow();
      }}
    >
      <label htmlFor={inputId} className="rbs-hidden">
        {props.label}
      </label>
      <div className="ai-chat-input-row">
        <textarea
          id={inputId}
          rows={1}
          value={props.draft}
          maxLength={MOST_MESSAGE_CHARACTERS}
          placeholder={props.example}
          onKeyDown={sendOnEnter}
          onChange={(event) => {
            props.onDraft(event.target.value);
          }}
        />
        <SendButton label={props.sendWords} canSend={canSend} />
      </div>
    </form>
  );
}
