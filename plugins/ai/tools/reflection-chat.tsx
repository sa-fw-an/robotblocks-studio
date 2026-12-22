import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Dropdown, isPlainObject } from '@rbs/plugin-api';
import type { PluginApi, ToolWindow } from '@rbs/plugin-api';
import { askMentor, askSummary, MENTORS } from '../ask-mentor';
import type { Mentor, ReflectMessage, TalkSetting } from '../ask-mentor';
import type { ChatReply } from '../chat-history';
import { keepSummaryStep } from '../kept-summary';
import { ChatWindow } from './chat-window';
import type { ChatWords } from './chat-window';
import { KeptSummaryCard } from './kept-summary-card';
import type { AiCheck } from './use-ai-check';
import { useChat } from './use-chat';

type MentorPickerProps = { api: PluginApi; mentor: Mentor; onPick: (mentor: Mentor) => void };

function MentorPicker({ api, mentor, onPick }: MentorPickerProps): ReactNode {
  const label = api.text.find('reflect.mentor');
  return (
    <label className="ai-mentor">
      <span>{label}</span>
      <Dropdown
        label={label}
        options={MENTORS.map((name) => ({
          value: name,
          label: api.text.find(`reflect.mentors.${name}`),
        }))}
        value={mentor}
        onChange={(value) => {
          const picked = MENTORS.find((name) => name === value);
          if (picked !== undefined) onPick(picked);
        }}
      />
    </label>
  );
}

// What the learner said they would try next, kept for the whole tool so the next talk can ask about it.
function previousNextStep(toolWindow: ToolWindow): string {
  const { saved } = toolWindow;
  return isPlainObject(saved) && typeof saved.nextStep === 'string' ? saved.nextStep : '';
}

// The end of a talk becomes the mentor's short closing, with the learner's next step if they gave one.
function closingOf(api: PluginApi, nextStep: string): ReflectMessage {
  const text =
    nextStep === ''
      ? api.text.find('reflect.closing')
      : api.text.find('reflect.closingNext').replace('{nextStep}', () => nextStep);
  return { role: 'mentor', text, isClosing: true };
}

/** The talk and how to ask the chosen mentor: with the learner's words, or with none to start or to sum up. */
export function useReflectionChat(api: PluginApi, toolWindow: ToolWindow) {
  const chat = useChat<ReflectMessage>();
  const [mentor, setMentor] = useState<Mentor>('guide');
  // Read when asking, so Try again asks the mentor picked now, and a new talk in this same window
  // already knows the last next step.
  const setting = useRef<TalkSetting>({ mentor, previousNextStep: previousNextStep(toolWindow) });
  const pickMentor = (picked: Mentor) => {
    setting.current = { ...setting.current, mentor: picked };
    setMentor(picked);
  };
  const askNext = async (
    sent: ReflectMessage[],
    stop: AbortSignal,
  ): Promise<ChatReply<ReflectMessage>> => {
    const reply = await askMentor(api, sent, setting.current, stop);
    if (!('end' in reply)) return reply;
    if (reply.end.nextStep !== '') {
      setting.current = { ...setting.current, previousNextStep: reply.end.nextStep };
      toolWindow.save({ nextStep: reply.end.nextStep });
    }
    return { message: closingOf(api, reply.end.nextStep) };
  };
  const sumUp = async (
    sent: ReflectMessage[],
    stop: AbortSignal,
  ): Promise<ChatReply<ReflectMessage>> => {
    const talkedAbout = api.program.read().id;
    const reply = await askSummary(api, sent, setting.current, stop);
    const project = api.program.read();
    // Another project may have been opened while the AI was writing.
    if ('message' in reply && project.id === talkedAbout) {
      api.program.apply(keepSummaryStep(project, reply.message.text));
    }
    return reply;
  };
  const askMentorNow = (isEnding: boolean) => {
    chat.send(undefined, isEnding ? sumUp : askNext);
  };
  const answer = (text: string) => {
    chat.send({ role: 'learner', text }, askNext);
  };
  return { chat, mentor, pickMentor, askMentorNow, answer };
}

type ReflectionChatProps = {
  api: PluginApi;
  check: AiCheck;
  talk: ReturnType<typeof useReflectionChat>;
};

// A button that asks the mentor with no words of the learner's: to start the talk, or to sum it up.
function mentorAction(api: PluginApi, talk: ReflectionChatProps['talk'], name: 'start' | 'sumUp') {
  return {
    name,
    label: api.text.find(`reflect.${name}`),
    act: () => {
      talk.askMentorNow(name === 'sumUp');
    },
  };
}

function reflectionWords(api: PluginApi): ChatWords {
  return {
    log: api.text.find('reflect.talk'),
    input: api.text.find('reflect.answer'),
    example: '',
  };
}

/** Ask's Reflection: a talk with a mentor about the project, then a summary of what was made and learned. */
export function ReflectionChat({ api, check, talk }: ReflectionChatProps): ReactNode {
  const { messages, state } = talk.chat;
  const hasAnswer = messages.some((message) => message.role === 'learner');
  // A summary or the closing ends the talk: New chat starts another.
  const isOver = messages.at(-1)?.title !== undefined || messages.at(-1)?.isClosing === true;
  // An answer the mentor has not taken yet, stopped or failed, would be left out of a summary.
  const isWaiting = state.kind === 'stopped' || state.kind === 'failed';
  const canSumUp = hasAnswer && !isOver && !isWaiting;
  return (
    <ChatWindow
      api={api}
      check={check}
      chat={talk.chat}
      words={reflectionWords(api)}
      speakers={{ mentor: api.text.find('reflect.mentor'), learner: api.text.find('chat.you') }}
      tools={<MentorPicker api={api} mentor={talk.mentor} onPick={talk.pickMentor} />}
      beforeChat={<KeptSummaryCard api={api} />}
      starters={[mentorAction(api, talk, 'start')]}
      actions={canSumUp ? [mentorAction(api, talk, 'sumUp')] : []}
      isInputOff={messages.length === 0 || isOver}
      renderMade={() => null}
      onSend={talk.answer}
    />
  );
}
