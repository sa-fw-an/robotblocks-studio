import type { PlainObject, PluginApi } from '@rbs/plugin-api';
import type { CodeService } from '../code/services';
import { askAi, badAnswer } from './ask-ai';
import { newestMessages } from './chat-history';
import type { ChatCap, ChatReply } from './chat-history';
import { programOutline } from './program-outline';

/** What the server stamped on a mentor's question when it made it. They go back with the question,
 * since the server decides each next turn from them, never from the words. */
type MentorStamps = { kind: string; engagement: string; simplified: boolean };

/** One message of Ask's Reflection talk: the mentor's, with its stamps, or the learner's. A summary
 * has a title; the closing that ends the talk is marked so the talk stops there. */
export type ReflectMessage = {
  role: 'mentor' | 'learner';
  text: string;
  title?: string;
  stamps?: MentorStamps;
  isClosing?: boolean;
};

/** The mentors to choose from: one for the whole project, one for its music, one for its code. */
export const MENTORS = ['guide', 'music', 'code'] as const;

/** One of the mentors, by the name the server knows it by. */
export type Mentor = (typeof MENTORS)[number];

/** What the talk is about besides its messages: the mentor, and what the learner said last time they would try next. */
export type TalkSetting = { mentor: Mentor; previousNextStep: string };

/** The mentor's reply: a message, why there is none, or the end of the talk with the learner's next step. */
type MentorReply = ChatReply<ReflectMessage> | { end: { nextStep: string } };

// The server reads the whole talk, up to 24 messages, since it counts the turns, and up to 20000 characters.
const CHAT_CAP: ChatCap = { mostMessages: 24, mostCharacters: 20_000 };

// The talk to sum up ends with an answer: the mentor's last question, not answered yet, is left out.
function answeredTalk(messages: readonly ReflectMessage[]): readonly ReflectMessage[] {
  return messages.at(-1)?.role === 'mentor' ? messages.slice(0, -1) : messages;
}

// A mentor message goes back with the stamps the server gave it; one without is a plain question.
function sentMessage({ role, text, stamps }: ReflectMessage): PlainObject {
  return stamps === undefined ? { role, text } : { role, text, ...stamps };
}

function talkBody(api: PluginApi, messages: readonly ReflectMessage[], setting: TalkSetting) {
  const project = api.program.read();
  // The talk starts with the mentor's question, so a cut talk starts with one too.
  const sent = newestMessages(messages, 'mentor', CHAT_CAP).map(sentMessage);
  return {
    outline: programOutline(project),
    project,
    plugins: api.services.get<CodeService>('code').listPlugins(),
    title: project.title,
    mentor: setting.mentor,
    previousNextStep: setting.previousNextStep,
    messages: sent,
  };
}

// The server's answer comes from outside the app, so each field is checked before it is kept.
function readTurn(api: PluginApi, answer: PlainObject, floorQuestion: string): MentorReply {
  const { end } = answer;
  if (typeof end === 'object' && end !== null && !Array.isArray(end)) {
    const nextStep = 'nextStep' in end && typeof end.nextStep === 'string' ? end.nextStep : '';
    return { end: { nextStep } };
  }
  const { kind, engagement, simplified } = answer;
  if (
    typeof kind !== 'string' ||
    typeof engagement !== 'string' ||
    typeof simplified !== 'boolean'
  ) {
    return badAnswer(api);
  }
  // A floor request has no words: the app asks its own simple question instead.
  const text = typeof answer.answer === 'string' ? answer.answer : floorQuestion;
  return { message: { role: 'mentor', text, stamps: { kind, engagement, simplified } } };
}

/** Sends the whole talk to Reflection's route and gives the mentor's next question, or the end of the talk. */
export async function askMentor(
  api: PluginApi,
  messages: readonly ReflectMessage[],
  setting: TalkSetting,
  stop: AbortSignal,
): Promise<MentorReply> {
  const body = { ...talkBody(api, messages, setting), isEnding: false };
  const result = await askAi(api, '/ai/reflect', body, stop);
  if ('words' in result) return result;
  const learnerTurns = messages.filter((message) => message.role === 'learner').length;
  return readTurn(api, result.answer, api.text.find(`reflect.floor.${String(learnerTurns % 3)}`));
}

/** Asks Reflection's route for a short note of the talk so far, shown under a Summary title. */
export async function askSummary(
  api: PluginApi,
  messages: readonly ReflectMessage[],
  setting: TalkSetting,
  stop: AbortSignal,
): Promise<ChatReply<ReflectMessage>> {
  const body = { ...talkBody(api, answeredTalk(messages), setting), isEnding: true };
  const result = await askAi(api, '/ai/reflect', body, stop);
  if ('words' in result) return result;
  const said = result.answer.answer;
  if (typeof said !== 'string') return badAnswer(api);
  return { message: { role: 'mentor', text: said, title: api.text.find('reflect.summary') } };
}
