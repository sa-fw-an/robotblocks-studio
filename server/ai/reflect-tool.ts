import type { JsonValue } from '../json.ts';
import type { AiTool } from './ai-route.ts';
import { replyWithAnswer } from './ai-route.ts';
import { CHILD_SAFE_RULES } from './child-safe.ts';
import { fieldOf } from './json-fields.ts';
import type { ModelRequest } from './model-types.ts';
import { readText } from './read-input.ts';

const MOST_OUTLINE_CHARACTERS = 20_000;
// Four questions and four answers: a talk of a few turns, then the summary.
const MOST_MESSAGES = 8;
const MOST_MESSAGE_CHARACTERS = 2_000;
const QUESTION_TOKENS = 300;
const SUMMARY_TOKENS = 500;

const TALK_RULES = `${CHILD_SAFE_RULES}

You are a friendly mentor. The learner has just made a project, and you help them think back on it.
You get the project as an outline: one block a line, by its full name like music.note, with blocks in a mouth indented under it.
- In your first message, say in one sentence what you think the project does, and ask if that is right.
- After that, say one kind and specific thing about the learner's answer, then ask one new question.
- Ask about what they made and why, what was hard and how they solved it, what they learned, and what they would try next.
- Ask one question at a time. Keep each message under 60 words.`;

const SUMMARY_RULES = `${TALK_RULES}

The talk is over: now sum up instead of asking. Write 3 to 5 lines that each start with "- ": what the learner made, what they learned, and one idea to try next. End with one short sentence that cheers them on. Ask no more questions.`;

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

function talkRequest(outline: string, talk: TalkMessage[], isEnding: boolean): ModelRequest {
  const project = `Here is the project I made:\n${outline === '' ? '(no blocks yet)' : outline}`;
  return {
    system: isEnding ? SUMMARY_RULES : TALK_RULES,
    messages: [
      { role: 'user', text: project },
      ...talk.map((message) => ({ role: modelRole(message), text: message.text })),
    ],
    maxTokens: isEnding ? SUMMARY_TOKENS : QUESTION_TOKENS,
  };
}

/** `POST /ai/reflect` with `{ outline, messages, isEnding }`: the mentor's next question, or with
 * `isEnding` a summary of the talk, as `{ answer }`. The server keeps nothing: the app sends the whole talk. */
export const reflectTool: AiTool = {
  toRequest(body) {
    const outline = readText(body, 'outline', MOST_OUTLINE_CHARACTERS);
    const talk = readTalk(body);
    const isEnding = fieldOf(body, 'isEnding');
    if (outline === undefined || talk === undefined || typeof isEnding !== 'boolean')
      return undefined;
    // A summary needs at least one answer to sum up.
    if (isEnding && talk.length === 0) return undefined;
    return talkRequest(outline, talk, isEnding);
  },
  toReply: replyWithAnswer,
};
