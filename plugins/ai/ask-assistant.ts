import { isPlainObject } from '@rbs/plugin-api';
import type { AppAction, PlainObject, PlainValue, PluginApi } from '@rbs/plugin-api';
import type { CodeService } from '../code/services';
import { askAi, badAnswer } from './ask-ai';
import { cutText, newestMessages } from './chat-history';
import type { ChatCap, ChatReply } from './chat-history';
import { failureText } from './debug-question';
import { findLastFailure } from './run-failures';

/** A checked place to learn more, from the server: its title and its web address. */
export type LearnLink = { title: string; url: string };

/** One message of Ask's Helper chat. The AI's may hold a program in the code language, and the
 * problem the app found reading it, when it still can't be read after one more try. */
export type AssistantMessage = {
  role: 'learner' | 'ai';
  text: string;
  code?: string;
  problem?: string;
  // The words offer a change, with no program yet: the app offers to ask for it.
  canChange?: boolean;
  // The Builder can do what was asked, and this mode can't: the app offers to switch.
  needsBuilder?: boolean;
  // Checked places to learn more, shown under the words.
  links?: LearnLink[];
  // Written by the app, not the learner: what was wrong with the AI's program.
  isFix?: boolean;
  // The program is in the project now, so it goes to the model as the project, not again here.
  isPut?: boolean;
};

// The server takes 12 messages; an AI message with a whole program can be long.
const CHAT_CAP: ChatCap = { mostMessages: 10, mostCharacters: 24_000 };

// The server cuts a longer AI message, and the model would take half a program for a whole one.
const MOST_MESSAGE_CHARACTERS = 12_000;

// The server takes no longer code; past this it reads the project's outline from its file.
const MOST_CODE_CHARACTERS = 20_000;

// A message as the model reads it: the AI's program goes back inside it, so "make it faster" can
// change it. A program put in the project goes only as the project, so a chat sends it once.
function sentText(message: AssistantMessage): string {
  if (message.code === undefined) return message.text;
  if (message.isPut === true) return `${message.text}\n\n(The program is in my project now.)`;
  const whole = `${message.text}\n\n\`\`\`js\n${message.code}\n\`\`\``;
  if (whole.length <= MOST_MESSAGE_CHARACTERS) return whole;
  return `${message.text}\n\n(The program is too long to send again.)`;
}

// The app's actions the AI may name. Ask is open already, so it never opens itself.
export function usableActions(api: PluginApi): AppAction[] {
  return api.actions.list().filter(({ name }) => !name.endsWith('.ai.ask'));
}

/** What the server needs to work on the project: every block, what the app can do, the plugins that are off, the
 * project as code and as its file, its last error, and the chat. */
export function chatBody(api: PluginApi, messages: readonly AssistantMessage[]): PlainObject {
  const code = api.services.get<CodeService>('code');
  const sent = newestMessages(messages, 'learner', CHAT_CAP).map((message) => ({
    role: message.role,
    text: sentText(message),
    ...(message.isFix === true ? { isFix: true } : {}),
  }));
  const error = failureText(api.program.read(), findLastFailure());
  const project = api.program.read();
  const written = code.write();
  const sentCode = written.length > MOST_CODE_CHARACTERS ? '' : written;
  return {
    // The short list of the blocks, for a request that must be small. A server from before `plugins` reads only this.
    guide: code.guide(),
    plugins: code.listPlugins(),
    offPlugins: api.actions.listOffPlugins(),
    appActions: usableActions(api),
    // For an answer to a message too short to tell its language from.
    language: document.documentElement.lang,
    code: sentCode,
    error,
    project,
    messages: sent,
  };
}

/** The AI's answer, or why there is none. */
type Reply = ChatReply<AssistantMessage>;

// The links come from outside the app, so only ones with a title and a plain web address are kept.
function readLinks(links: PlainValue | undefined): LearnLink[] {
  if (!Array.isArray(links)) return [];
  const list: readonly PlainValue[] = links;
  return list.flatMap((link) => {
    if (!isPlainObject(link)) return [];
    const { title, url } = link;
    if (typeof title !== 'string' || typeof url !== 'string' || !/^https?:\/\//.test(url))
      return [];
    return [{ title, url }];
  });
}

// The answer's words, whether they offer a change, and its links; the program, if any, is read after.
function readAnswer(api: PluginApi, answer: PlainObject): AssistantMessage | undefined {
  if (typeof answer.answer !== 'string') return undefined;
  const text = answer.answer === '' ? api.text.find('debug.made') : answer.answer;
  const message: AssistantMessage = { role: 'ai', text, links: readLinks(answer.links) };
  if (answer.needsBuilder === true) return { ...message, needsBuilder: true };
  return answer.canChange === true ? { ...message, canChange: true } : message;
}

async function askOnce(
  api: PluginApi,
  messages: readonly AssistantMessage[],
  stop: AbortSignal,
): Promise<Reply> {
  const result = await askAi(api, '/ai/debug', chatBody(api, messages), stop);
  if ('words' in result) return result;
  const message = readAnswer(api, result.answer);
  if (message === undefined) return badAnswer(api);
  const { code } = result.answer;
  if (typeof code !== 'string') return { message };
  const problem = api.services.get<CodeService>('code').findProblem(code);
  return { message: problem === undefined ? { ...message, code } : { ...message, code, problem } };
}

// A problem can quote a word of any length, and the server refuses a learner's message over 2000 characters.
const MOST_PROBLEM_CHARACTERS = 1_000;

/** Sent for the model only, never shown: what the app couldn't read, so it writes the program again. */
export function fixRequest(problem: string): AssistantMessage {
  return {
    role: 'learner',
    isFix: true,
    text: `The app can't use that code: ${cutText(problem, MOST_PROBLEM_CHARACTERS)} Write the whole program again, fixed, keeping to the code language. The learner sees only this answer, so say what the program makes for their wish and never mention a mistake or a fix.`,
  };
}

/** Sends the chat to the Helper's route and gives the AI's answer. A program the app can't read
 * goes back once with its problem, for a fixed one; if that fails too, the first answer is kept with its problem. */
export async function askAssistant(
  api: PluginApi,
  messages: readonly AssistantMessage[],
  stop: AbortSignal,
): Promise<Reply> {
  const first = await askOnce(api, messages, stop);
  if ('words' in first || first.message.problem === undefined) return first;
  const withFix = [...messages, first.message, fixRequest(first.message.problem)];
  const second = await askOnce(api, withFix, stop);
  const isFixed = 'message' in second && second.message.code !== undefined;
  if (!isFixed || second.message.problem !== undefined) return first;
  return second;
}
