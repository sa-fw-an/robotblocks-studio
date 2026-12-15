import type { PluginApi } from '@rbs/plugin-api';
import { askAi } from './ask-ai';
import { newestMessages } from './chat-history';
import type { ChatCap, ChatReply } from './chat-history';
import { programOutline } from './program-outline';

/** One message of AI Reflection's talk: the mentor's (the model's) or the learner's. A summary has a title. */
export type ReflectMessage = { role: 'mentor' | 'learner'; text: string; title?: string };

/** The mentors to choose from: one for the whole project, one for its music, one for its code. */
export const MENTORS = ['guide', 'music', 'code'] as const;

/** One of the mentors, by the name the server knows it by. */
export type Mentor = (typeof MENTORS)[number];

// The server takes 20 messages; mentor and learner messages are short.
const CHAT_CAP: ChatCap = { mostMessages: 16, mostCharacters: 12_000 };

// The talk to sum up ends with an answer: the mentor's last question, not answered yet, is left out.
function answeredTalk(messages: readonly ReflectMessage[]): readonly ReflectMessage[] {
  return messages.at(-1)?.role === 'mentor' ? messages.slice(0, -1) : messages;
}

/** Sends the talk to AI Reflection's route and gives the mentor's next message, or with `isEnding` its summary. */
export async function askMentor(
  api: PluginApi,
  messages: readonly ReflectMessage[],
  mentor: Mentor,
  isEnding: boolean,
): Promise<ChatReply<ReflectMessage>> {
  const talk = isEnding ? answeredTalk(messages) : messages;
  // The talk starts with the mentor's question, so a cut talk starts with one too.
  const sent = newestMessages(talk, 'mentor', CHAT_CAP).map(({ role, text }) => ({ role, text }));
  const outline = programOutline(api.program.read());
  const result = await askAi(api, '/ai/reflect', { outline, mentor, messages: sent, isEnding });
  if (!result.isAnswered) return { words: result.words };
  const said = result.answer.answer;
  if (typeof said !== 'string') return { words: api.text.find('problems.badAnswer') };
  const title = isEnding ? api.text.find('reflect.summary') : undefined;
  return {
    message:
      title === undefined ? { role: 'mentor', text: said } : { role: 'mentor', text: said, title },
  };
}
