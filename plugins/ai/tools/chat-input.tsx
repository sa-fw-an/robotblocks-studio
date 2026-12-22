import type { KeyboardEvent, MouseEvent, ReactNode, RefObject } from 'react';
import { Icon } from '@rbs/plugin-api';

// The server takes a learner's message of up to 2000 characters.
const MOST_MESSAGE_CHARACTERS = 2_000;

type ChatInputProps = {
  box: RefObject<HTMLTextAreaElement | null>;
  label: string;
  example: string;
  sendWords: string;
  stopWords: string;
  draft: string;
  isOff: boolean;
  isThinking: boolean;
  onDraft: (text: string) => void;
  onSend: (text: string) => void;
  onStop: () => void;
};

// The second click of a double click on Send lands on Stop, and must not stop the answer.
function skipDoubleClick(event: MouseEvent): void {
  if (event.detail > 1) event.preventDefault();
}

type SendButtonProps = Pick<ChatInputProps, 'isThinking' | 'sendWords' | 'stopWords'> & {
  canSend: boolean;
};

// One button that is Send, then Stop while the AI answers, so the focus stays on it.
function SendButton({ isThinking, canSend, sendWords, stopWords }: SendButtonProps): ReactNode {
  return (
    <button
      type="submit"
      className="rbs-tool-main ai-send"
      aria-label={isThinking ? stopWords : sendWords}
      disabled={!isThinking && !canSend}
      onClick={isThinking ? skipDoubleClick : undefined}
    >
      <Icon name={isThinking ? 'stop' : 'send'} />
    </button>
  );
}

function sendOnEnter(event: KeyboardEvent<HTMLTextAreaElement>, sendNow: () => void): void {
  // While an input method builds a word, like Japanese or Chinese, Enter picks the word instead.
  if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
  event.preventDefault();
  sendNow();
}

/** The box at the bottom of a chat and its Send button, which shows only an arrow, or Stop while the AI answers.
 * Enter sends; Shift+Enter starts a new line. A blank box sends nothing. */
export function ChatInput(props: ChatInputProps): ReactNode {
  const canSend = !props.isOff && props.draft.trim() !== '';
  const sendNow = () => {
    if (canSend) props.onSend(props.draft.trim());
  };
  return (
    <form
      className="ai-chat-input"
      onSubmit={(event) => {
        event.preventDefault();
        if (props.isThinking) props.onStop();
        else sendNow();
      }}
    >
      <div className="ai-chat-input-row">
        <textarea
          ref={props.box}
          aria-label={props.label}
          rows={1}
          value={props.draft}
          maxLength={MOST_MESSAGE_CHARACTERS}
          placeholder={props.example}
          onKeyDown={(event) => {
            sendOnEnter(event, sendNow);
          }}
          onChange={(event) => {
            props.onDraft(event.target.value);
          }}
        />
        <SendButton
          isThinking={props.isThinking}
          canSend={canSend}
          sendWords={props.sendWords}
          stopWords={props.stopWords}
        />
      </div>
    </form>
  );
}
