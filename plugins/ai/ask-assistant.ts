import type { PlainObject, PluginApi } from '@rbs/plugin-api';
import type { CodeService } from '../code/services';
import { askAi } from './ask-ai';
import { newestMessages } from './chat-history';
import type { ChatCap, ChatReply } from './chat-history';
import { failureText } from './debug-question';
import { findLastFailure } from './run-failures';

/** One message of the AI Debugger's chat. The AI's may hold a program in the code language, and the
 * problem the app found reading it, when it still can't be read after one more try. */
export type AssistantMessage = {
  role: 'learner' | 'ai';
  text: string;
  code?: string;
  problem?: string;
  // The program is in the project now, so it goes to the model as the project, not again here.
  isPut?: boolean;
};

// The server takes 12 messages; an AI message with a whole program can be long.
const CHAT_CAP: ChatCap = { mostMessages: 10, mostCharacters: 24_000 };

// A message as the model reads it: the AI's program goes back inside it, so "make it faster" can
// change it. A program put in the project goes only as the project, so a chat sends it once.
function sentText(message: AssistantMessage): string {
  if (message.code === undefined) return message.text;
  if (message.isPut === true) return `${message.text}\n\n(The program is in my project now.)`;
  return `${message.text}\n\n\`\`\`js\n${message.code}\n\`\`\``;
}

function chatBody(api: PluginApi, messages: readonly AssistantMessage[]): PlainObject {
  const code = api.services.get<CodeService>('code');
  const sent = newestMessages(messages, 'learner', CHAT_CAP).map((message) => ({
    role: message.role,
    text: sentText(message),
  }));
  const error = failureText(api.program.read(), findLastFailure());
  return { guide: code.guide(), code: code.write(), error, messages: sent };
}

/** The AI's answer, or words that say why there is none. */
type Reply = ChatReply<AssistantMessage>;

async function askOnce(api: PluginApi, messages: readonly AssistantMessage[]): Promise<Reply> {
  const result = await askAi(api, '/ai/debug', chatBody(api, messages));
  if (!result.isAnswered) return { words: result.words };
  const { answer, code } = result.answer;
  if (typeof answer !== 'string') return { words: api.text.find('problems.badAnswer') };
  const text = answer === '' ? api.text.find('debug.made') : answer;
  if (typeof code !== 'string') return { message: { role: 'ai', text } };
  const problem = api.services.get<CodeService>('code').findProblem(code);
  return {
    message:
      problem === undefined ? { role: 'ai', text, code } : { role: 'ai', text, code, problem },
  };
}

// Sent for the model only, never shown: what the app couldn't read, so it writes the program again.
function fixRequest(problem: string): AssistantMessage {
  return {
    role: 'learner',
    text: `The app can't read that code: ${problem} Write the whole program again, fixed, keeping to the code language. Answer as if for the first time: the learner sees only this answer.`,
  };
}

/** Sends the chat to the AI Debugger's route and gives the AI's answer. A program the app can't read
 * goes back once with its problem, for a fixed one; if that fails too, the first answer is kept with its problem. */
export async function askAssistant(
  api: PluginApi,
  messages: readonly AssistantMessage[],
): Promise<Reply> {
  const first = await askOnce(api, messages);
  if ('words' in first || first.message.problem === undefined) return first;
  const second = await askOnce(api, [
    ...messages,
    first.message,
    fixRequest(first.message.problem),
  ]);
  const isFixed = 'message' in second && second.message.code !== undefined;
  if (!isFixed || second.message.problem !== undefined) return first;
  return second;
}
