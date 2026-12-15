import { fieldOf, readTrimmedText } from '../json.ts';
import type { JsonValue } from '../json.ts';
import type { AiTool } from './ai-route.ts';
import { replyWithAnswer } from './ai-route.ts';
import { CHILD_SAFE_RULES } from './child-safe.ts';
import type { ModelRequest } from './model-types.ts';

const MOST_OUTLINE_CHARACTERS = 20_000;
// Ten questions and ten answers: the app sends only the newest turns of a longer talk.
const MOST_MESSAGES = 20;
const MOST_MESSAGE_CHARACTERS = 2_000;
const QUESTION_TOKENS = 300;
const SUMMARY_TOKENS = 500;

const TALK_RULES = `${CHILD_SAFE_RULES}

You are a friendly mentor. The learner has just made a project, and you help them think back on it.
You get the project as an outline: one block a line, by its full name like music.note, with blocks in a mouth indented under it.
- In your first message, say in one sentence what you think the project does, and ask if that is right.
- After that, say one kind and specific thing about the learner's answer, then ask one new question.
- Ask about what they made and why, what was hard and how they solved it, what they learned, and what they would try next.
- When the learner asks you something, answer it kindly in a few words first.
- Ask one question at a time. Keep each message under 60 words.`;

// What each mentor the learner can choose talks about most.
const MENTORS: Readonly<Record<string, string>> = {
  guide:
    'You are a guide: ask about the whole project, the idea behind it, how it was made, and what was learned.',
  music:
    'You are a music mentor: ask mostly about the music, like the tune, the rhythm, the instruments and how it feels.',
  code: 'You are a coding mentor: ask mostly about how the program works, like loops, the order of blocks, and bugs fixed.',
};

const SUMMARY_RULES = `The talk is over: now sum up instead of asking. Write 3 to 5 lines that each start with "- ": what the learner made, what they learned, and one idea to try next. End with one short sentence that cheers them on. Ask no more questions.`;

const SUM_UP_NOW = 'Now please sum up our talk, as the rules say: no more questions.';

/** One message of the talk as the app sends it: the mentor's (the model's) or the learner's. */
type TalkMessage = { role: 'mentor' | 'learner'; text: string };

// The talk alternates, mentor first, so it is empty or ends with the learner's answer.
function readTalk(body: JsonValue | undefined): TalkMessage[] | undefined {
  const messages = fieldOf(body, 'messages');
  if (!Array.isArray(messages) || messages.length > MOST_MESSAGES || messages.length % 2 === 1) {
    return undefined;
  }
  const talk: TalkMessage[] = [];
  for (const [index, message] of messages.entries()) {
    const role = index % 2 === 0 ? 'mentor' : 'learner';
    const text = fieldOf(message, 'text');
    if (fieldOf(message, 'role') !== role || typeof text !== 'string') return undefined;
    // A blank message is refused: some providers, like Anthropic, refuse one too.
    if (text.trim() === '' || text.length > MOST_MESSAGE_CHARACTERS) return undefined;
    talk.push({ role, text });
  }
  return talk;
}

// The mentor's words are the model's own.
function modelRole(message: TalkMessage): 'assistant' | 'user' {
  return message.role === 'mentor' ? 'assistant' : 'user';
}

/** What a request is made from: the project's outline, the talk, the chosen mentor's words, and whether to sum up. */
type Talk = { outline: string; talk: TalkMessage[]; mentor: string; isEnding: boolean };

function talkRequest({ outline, talk, mentor, isEnding }: Talk): ModelRequest {
  const project = `Here is the project I made:\n${outline === '' ? '(no blocks yet)' : outline}`;
  const rules = `${TALK_RULES}\n${mentor}`;
  return {
    system: isEnding ? `${rules}\n\n${SUMMARY_RULES}` : rules,
    messages: [
      { role: 'user', text: project },
      ...talk.map((message, index) => ({
        role: modelRole(message),
        // The last answer asks for the summary too, so the model sums up instead of asking more.
        text:
          isEnding && index === talk.length - 1 ? `${message.text}\n\n${SUM_UP_NOW}` : message.text,
      })),
    ],
    maxTokens: isEnding ? SUMMARY_TOKENS : QUESTION_TOKENS,
  };
}

// The chosen mentor's words; a mentor the server doesn't know is refused.
function readMentor(body: JsonValue | undefined): string | undefined {
  const mentor = fieldOf(body, 'mentor');
  if (typeof mentor !== 'string' || !Object.hasOwn(MENTORS, mentor)) return undefined;
  return MENTORS[mentor];
}

/** `POST /ai/reflect` with `{ outline, mentor, messages, isEnding }`: the mentor's (`guide`, `music` or
 * `code`) next question, or with `isEnding` a summary, as `{ answer }`. The app sends the talk each time. */
export const reflectTool: AiTool = {
  toRequest(body) {
    const outline = readTrimmedText(fieldOf(body, 'outline'), MOST_OUTLINE_CHARACTERS);
    const talk = readTalk(body);
    const mentor = readMentor(body);
    const isEnding = fieldOf(body, 'isEnding');
    if (outline === undefined || talk === undefined || mentor === undefined) return undefined;
    if (typeof isEnding !== 'boolean') return undefined;
    // A summary needs at least one answer to sum up.
    if (isEnding && talk.length === 0) return undefined;
    return talkRequest({ outline, talk, mentor, isEnding });
  },
  toReply: replyWithAnswer,
};
