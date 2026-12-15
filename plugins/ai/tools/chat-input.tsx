import type { KeyboardEvent, ReactNode } from 'react';
import { useId } from 'react';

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

/** The box at the bottom of a chat and its Send button. Enter sends; Shift+Enter starts a new line.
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
      <label htmlFor={inputId}>{props.label}</label>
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
        <button type="submit" className="rbs-tool-main" disabled={!canSend}>
          {props.sendWords}
        </button>
      </div>
    </form>
  );
}
