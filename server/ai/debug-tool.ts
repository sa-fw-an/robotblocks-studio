import { fieldOf, readTrimmedText } from '../json.ts';
import type { AiTool } from './ai-route.ts';
import { replyWithAnswer } from './ai-route.ts';
import { CHILD_SAFE_RULES } from './child-safe.ts';

const MOST_OUTLINE_CHARACTERS = 20_000;
const MOST_ERROR_CHARACTERS = 1_000;
const MOST_QUESTION_CHARACTERS = 500;
// A hint is a few short sentences.
const HINT_TOKENS = 400;

const DEBUG_RULES = `${CHILD_SAFE_RULES}

You are a patient coding coach. You get the learner's program as an outline, the error it shows (if any), and their question.
In the outline each line is one block, by its full name like music.note, then its slot values. A block in a mouth is indented under the mouth's name. A value in brackets is a block plugged into that slot. The line marked "<- red" is the block that failed.
- In 2 to 5 short sentences, explain what goes wrong and why, naming the block.
- Then give one hint, or ask one question, that leads the learner to the fix. Do not give the whole fixed program: let them find it.
- If nothing looks wrong, say what the program does and suggest one small thing to try.`;

/** `POST /ai/debug` with `{ outline, error, question }`: a hint that explains, as `{ answer }`. */
export const debugTool: AiTool = {
  toRequest(body) {
    const outline = readTrimmedText(fieldOf(body, 'outline'), MOST_OUTLINE_CHARACTERS);
    const error = readTrimmedText(fieldOf(body, 'error'), MOST_ERROR_CHARACTERS);
    const question = readTrimmedText(fieldOf(body, 'question'), MOST_QUESTION_CHARACTERS);
    if (outline === undefined || error === undefined || question === undefined) return undefined;
    const text = [
      `My program:\n${outline === '' ? '(no blocks yet)' : outline}`,
      `The error: ${error === '' ? 'none' : error}`,
      `My question: ${question === '' ? 'What is wrong, and how can I fix it?' : question}`,
    ].join('\n\n');
    return { system: DEBUG_RULES, messages: [{ role: 'user', text }], maxTokens: HINT_TOKENS };
  },
  toReply: replyWithAnswer,
};
