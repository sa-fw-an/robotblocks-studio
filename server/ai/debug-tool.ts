import { fieldOf, readTrimmedText } from '../json.ts';
import type { Reply } from '../json.ts';
import type { AiTool } from './ai-route.ts';
import { readChat } from './chat-messages.ts';
import type { ChatLimits } from './chat-messages.ts';
import { CHILD_SAFE_RULES } from './child-safe.ts';
import { codeProblem } from './code-check.ts';
import { CODE_CHECK, CODE_RULES, GUIDE_INTRO } from './code-rules.ts';

// The guide lists every block of the app, about 15000 characters today, so it has room to grow.
const MOST_GUIDE_CHARACTERS = 40_000;
const MOST_CODE_CHARACTERS = 20_000;
const MOST_ERROR_CHARACTERS = 1_000;
// The app sends the newest turns only; an AI turn may hold a whole program.
const CHAT_LIMITS: ChatLimits = { mostMessages: 12, mostLearnerChars: 2_000, mostAiChars: 12_000 };
// A whole program, like a song of 60 notes and a drawing, with room for a model that thinks first.
const ANSWER_TOKENS = 8_000;
// The first fenced code block in the answer, like ```js … ```.
const CODE_BLOCK = /```[a-z]*\n([\s\S]*?)```/i;

const ASSISTANT_RULES = `${CHILD_SAFE_RULES}

You are a patient coding coach inside the app. You chat with the learner.
Each time, you get the learner's open project written in the app's code language, the error it showed when they last pressed Play (if any), and the chat so far.

Decide what the learner wants:
- A question, like "why doesn't it play?" or "what does repeat do?": answer in words, in 2 to 5 short sentences. For a real bug, explain what goes wrong and why, naming the block, then give one hint or ask one question that leads to the fix. Do not give the whole fix: let them find it. Write no program then.
- A wish to make something new, like "make a song with a drawing", or to change or fix their project, like "make it faster" or "fix my project": write the WHOLE program in the code language, in one fenced code block that starts with \`\`\`js. Before it, write 1 to 3 short sentences that say what the program does. Write nothing after the code block.
When you change or fix the open project, start from its code and keep everything the learner did not ask to change. When you change a program you wrote earlier in this chat, start from that one.`;

/** The model's words split into the words to show and the program, when it wrote one. */
export function splitProgram(text: string): { answer: string; code?: string } {
  const found = CODE_BLOCK.exec(text);
  const code = found?.[1]?.trim();
  if (found === null || code === undefined || !code.includes('async function')) {
    return { answer: text };
  }
  const answer = text.replace(found[0], '').trim();
  return { answer, code };
}

function readContext(body: unknown) {
  const guide = readTrimmedText(fieldOf(body, 'guide'), MOST_GUIDE_CHARACTERS);
  const code = readTrimmedText(fieldOf(body, 'code'), MOST_CODE_CHARACTERS);
  const error = readTrimmedText(fieldOf(body, 'error'), MOST_ERROR_CHARACTERS);
  if (guide === undefined || code === undefined || error === undefined) return undefined;
  return { guide, code, error };
}

// The open project goes before the chat, so the newest message is still the learner's.
function projectMessage(code: string, error: string): string {
  return [
    `My open project:\n\`\`\`js\n${code === '' ? '// no blocks yet' : code}\n\`\`\``,
    `The error when I last pressed Play: ${error === '' ? 'none' : error}`,
  ].join('\n\n');
}

function replyWithProgram(text: string): Reply {
  const { answer, code } = splitProgram(text);
  return { status: 200, body: code === undefined ? { answer } : { answer, code } };
}

/** `POST /ai/debug` with `{ guide, code, error, messages }`: the AI Debugger's chat. The reply is
 * `{ answer }`, or `{ answer, code }` when the model wrote a program for the app to read. */
export const debugTool: AiTool = {
  toRequest(body) {
    const context = readContext(body);
    const chat = readChat(body, CHAT_LIMITS);
    if (context === undefined || chat === undefined) return undefined;
    const system = [
      ASSISTANT_RULES,
      CODE_RULES,
      `${GUIDE_INTRO}\n${context.guide}`,
      CODE_CHECK,
    ].join('\n\n');
    const project = { role: 'user' as const, text: projectMessage(context.code, context.error) };
    const understood = {
      role: 'assistant' as const,
      text: 'I have your project. What shall we do?',
    };
    return { system, messages: [project, understood, ...chat], maxTokens: ANSWER_TOKENS };
  },
  // A program with a common mistake goes back to the model once; still wrong, it goes to the app,
  // which reads it with its own reader and asks again itself.
  toReply(text) {
    const { code } = splitProgram(text);
    const problem = code === undefined ? undefined : codeProblem(code);
    return problem === undefined ? replyWithProgram(text) : { problem };
  },
  toReplyAnyway: replyWithProgram,
};
