import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import './ai.css';
import { askMentor, MENTORS } from '../ask-mentor';
import type { Mentor, ReflectMessage } from '../ask-mentor';
import { ChatWindow } from './chat-window';
import type { ChatWords } from './chat-window';
import { useAiCheck } from './use-ai-check';
import { useChat } from './use-chat';

type MentorPickerProps = { api: PluginApi; mentor: Mentor; onPick: (mentor: Mentor) => void };

function MentorPicker({ api, mentor, onPick }: MentorPickerProps): ReactNode {
  const pickerId = useId();
  return (
    <span className="ai-mentor">
      <label htmlFor={pickerId}>{api.text.find('reflect.mentor')}</label>
      <select
        id={pickerId}
        value={mentor}
        onChange={(event) => {
          const picked = MENTORS.find((name) => name === event.target.value);
          if (picked !== undefined) onPick(picked);
        }}
      >
        {MENTORS.map((name) => (
          <option key={name} value={name}>
            {api.text.find(`reflect.mentors.${name}`)}
          </option>
        ))}
      </select>
    </span>
  );
}

type ReflectionToolsProps = MentorPickerProps & { canSumUp: boolean; onSumUp: () => void };

// The toolbar's own part: the mentor to talk with, and Sum up now.
function ReflectionTools(props: ReflectionToolsProps): ReactNode {
  return (
    <>
      <MentorPicker api={props.api} mentor={props.mentor} onPick={props.onPick} />
      <button type="button" className="ai-quiet" disabled={!props.canSumUp} onClick={props.onSumUp}>
        {props.api.text.find('reflect.sumUp')}
      </button>
    </>
  );
}

// The words AI Reflection's chat shows.
function reflectWords(api: PluginApi): ChatWords {
  return {
    log: api.text.find('reflect.talk'),
    intro: api.text.find('reflect.intro'),
    input: api.text.find('reflect.answer'),
    example: '',
  };
}

// The talk and how to ask the chosen mentor: with the learner's words, or with none to start or to sum up.
function useReflectionChat(api: PluginApi) {
  const chat = useChat<ReflectMessage>();
  const [mentor, setMentor] = useState<Mentor>('guide');
  const ask = (isEnding: boolean) => (sent: ReflectMessage[]) =>
    askMentor(api, sent, mentor, isEnding);
  const askMentorNow = (isEnding: boolean) => () => {
    chat.send(undefined, ask(isEnding));
  };
  const answer = (text: string) => {
    chat.send({ role: 'learner', text }, ask(false));
  };
  return { chat, mentor, setMentor, askMentorNow, answer };
}

/** AI Reflection: a talk with a mentor about the project, then a summary of what was made and learned. */
export function ReflectionView({ api }: ToolProps): ReactNode {
  const check = useAiCheck(api);
  const { chat, mentor, setMentor, askMentorNow, answer } = useReflectionChat(api);
  const isOff = check.kind !== 'on' || chat.state.isThinking;
  const hasAnswer = chat.messages.some((message) => message.role === 'learner');
  const isSummed = chat.messages.at(-1)?.title !== undefined;
  return (
    <ChatWindow
      api={api}
      check={check}
      chat={chat}
      words={reflectWords(api)}
      speakers={{ mentor: api.text.find('reflect.mentor'), learner: api.text.find('chat.you') }}
      tools={
        <ReflectionTools
          api={api}
          mentor={mentor}
          onPick={setMentor}
          canSumUp={!isOff && hasAnswer && !isSummed}
          onSumUp={askMentorNow(true)}
        />
      }
      emptyAction={
        <button
          type="button"
          className="rbs-tool-main"
          disabled={isOff}
          onClick={askMentorNow(false)}
        >
          {api.text.find('reflect.start')}
        </button>
      }
      // After the summary the talk is over: New chat starts another.
      isInputOff={chat.messages.length === 0 || isSummed}
      renderMade={() => null}
      onSend={answer}
    />
  );
}
