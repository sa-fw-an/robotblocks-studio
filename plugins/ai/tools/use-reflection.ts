import { useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { askAi } from '../ask-ai';
import type { AiAnswer } from '../ask-ai';
import { programOutline } from '../program-outline';
import type { Asking } from './use-ask';

/** One message of the talk: the mentor's question (the model's) or the learner's answer. */
export type TalkMessage = { role: 'mentor' | 'learner'; text: string };

// After this many answers the mentor sums up, so a talk is a few turns. The server takes up to 4.
const MOST_ANSWERS = 3;

// What the mentor said, or the words for why there is nothing to show.
function mentorWords(api: PluginApi, result: AiAnswer): { said: string } | { words: string } {
  if (!result.isAnswered) return { words: result.words };
  const said = result.answer.answer;
  return typeof said === 'string' ? { said } : { words: api.text.find('problems.badAnswer') };
}

// The talk to sum up ends with an answer: the mentor's last question, not answered yet, is left out.
function answeredTalk(messages: TalkMessage[]): TalkMessage[] {
  return messages.at(-1)?.role === 'mentor' ? messages.slice(0, -1) : messages;
}

// What the window shows once the mentor has answered: the talk and its new question; or, for a summary,
// the talk with its last answer. Sum up now sends less than is shown, so then the shown talk stays.
function talkAfter(
  shown: TalkMessage[],
  talk: TalkMessage[],
  said: string,
  isEnding: boolean,
): TalkMessage[] {
  if (!isEnding) return [...talk, { role: 'mentor', text: said }];
  return talk.length > shown.length ? talk : shown;
}

/** A short talk with an AI mentor about the project, then a summary. Nothing is kept: closing the window ends it. */
export function useReflection(api: PluginApi) {
  const [messages, setMessages] = useState<TalkMessage[]>([]);
  const [summary, setSummary] = useState<string | undefined>();
  const [asking, setAsking] = useState<Asking>({ kind: 'idle' });

  // The talk shows a new message only once the mentor has answered, so a failed ask changes nothing.
  const send = (talk: TalkMessage[], isEnding: boolean) => {
    setAsking({ kind: 'asking' });
    const body = { outline: programOutline(api.program.read()), messages: talk, isEnding };
    void askAi(api, '/ai/reflect', body).then((result) => {
      const text = mentorWords(api, result);
      if ('words' in text) {
        setAsking({ kind: 'problem', words: text.words });
        return;
      }
      setAsking({ kind: 'answered', answer: { answer: text.said } });
      setMessages(talkAfter(messages, talk, text.said, isEnding));
      if (isEnding) setSummary(text.said);
    });
  };

  const answerCount = messages.filter((message) => message.role === 'learner').length;
  return {
    messages,
    summary,
    asking,
    canSumUp: answerCount > 0 && summary === undefined,
    start: () => {
      send([], false);
    },
    answer: (text: string) => {
      send([...messages, { role: 'learner', text }], answerCount + 1 >= MOST_ANSWERS);
    },
    sumUp: () => {
      send(answeredTalk(messages), true);
    },
    restart: () => {
      setMessages([]);
      setSummary(undefined);
      setAsking({ kind: 'idle' });
    },
  };
}
