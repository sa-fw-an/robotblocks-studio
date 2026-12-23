import type { PluginApi } from '@rbs/plugin-api';
import { askAi, badAnswer } from './ask-ai';
import { newestMessages } from './chat-history';
import type { ChatCap, ChatReply } from './chat-history';

/** One message of Ask's Tune maker chat. The AI's holds the tune it made, in ABC notation, and
 * whether it is in the project now. */
export type TuneMessage = {
  role: 'learner' | 'ai';
  text: string;
  abc?: string;
  isPut?: boolean;
  // The learner asked for something other than a tune, which the Builder can do: the app offers to switch.
  needsBuilder?: boolean;
};

// The server takes 12 messages; a tune is a few thousand characters at most.
const CHAT_CAP: ChatCap = { mostMessages: 10, mostCharacters: 16_000 };

// The server refuses the whole chat when one AI message, with its tune, is longer than this.
const MOST_MESSAGE_CHARACTERS = 5_000;

// The tune goes back inside the AI's message, so "slower" changes the tune it made last.
function sentText(message: TuneMessage): string {
  if (message.abc === undefined) return message.text;
  const whole = `${message.text}\n\n${message.abc}`;
  if (whole.length <= MOST_MESSAGE_CHARACTERS) return whole;
  return `${message.text}\n\n(The tune is too long to send again.)`;
}

/** Sends the chat to the Tune maker's route and gives the AI's tune with its words. */
export async function askTune(
  api: PluginApi,
  messages: readonly TuneMessage[],
  stop: AbortSignal,
): Promise<ChatReply<TuneMessage>> {
  const sent = newestMessages(messages, 'learner', CHAT_CAP).map((message) => ({
    role: message.role,
    text: sentText(message),
  }));
  const result = await askAi(api, '/ai/tune', { messages: sent }, stop);
  if ('words' in result) return result;
  const { abc, answer } = result.answer;
  if (result.answer.needsBuilder === true && typeof answer === 'string')
    return { message: { role: 'ai', text: answer, needsBuilder: true } };
  if (typeof abc !== 'string') return badAnswer(api);
  const text = typeof answer === 'string' && answer !== '' ? answer : api.text.find('tune.made');
  return { message: { role: 'ai', text, abc } };
}
