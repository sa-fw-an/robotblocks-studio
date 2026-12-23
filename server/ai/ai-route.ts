import type { JsonValue, Reply } from '../json.ts';
import type { Handler } from '../routes.ts';
import type { AiConfig } from './ai-config.ts';
import type { AiLimit, Asker } from './ai-limits.ts';
import { askModel } from './ask-model.ts';
import type { ModelRequest } from './model-types.ts';
import { isPromptTooLong } from './prompt-text.ts';

/** The answer to a body with a field missing, wrong or too long. */
export const BAD_REQUEST: Reply = { status: 400, body: { error: 'bad-request' } };

/** What a tool makes of the model's words: the reply, or what is wrong with them, to ask the model once more. */
type ToolReply = Reply | { problem: string };

/** One AI tool's part of a route: what to ask the model for a body, or undefined when the body is wrong;
 * and the reply for the model's words, which may need the body again, like the links it offered. */
export type AiTool = {
  toRequest(body: JsonValue | undefined): ModelRequest | undefined;
  toReply(text: string, body: JsonValue | undefined): ToolReply;
  // The reply for words still wrong after asking again, when the app can show them anyway; without it, the problem.
  toReplyAnyway?(text: string, body: JsonValue | undefined): Reply;
};

const BAD_ANSWER: Reply = { status: 502, body: { error: 'bad-answer' } };
const TOO_BIG: Reply = { status: 413, body: { error: 'too-big' } };

// The model's first answer, then what is wrong with it, so the next answer can fix it.
function askAgain(request: ModelRequest, text: string, problem: string): ModelRequest {
  const fixIt = `That can't be read: ${problem}. Write the whole answer again, fixed. Answer as if for the first time: the learner sees only this answer.`;
  return {
    ...request,
    messages: [...request.messages, { role: 'assistant', text }, { role: 'user', text: fixIt }],
  };
}

function writeProblem(problem: string, detail: string): void {
  // For whoever runs the server; it never holds the key.
  process.stderr.write(`ai: ${problem} (${detail})\n`);
}

/** The model's words, or the reply for why there are none. */
export async function askForText(
  config: AiConfig,
  request: ModelRequest,
  asker: Asker,
): Promise<string | Reply> {
  if (isPromptTooLong(request)) return TOO_BIG;
  const answer = await askModel(config, request, asker);
  if ('text' in answer) return answer.text;
  writeProblem(answer.problem, answer.detail);
  if (answer.problem === 'all-used-today') return limitReply(answer.problem);
  return { status: 502, body: { error: answer.problem } };
}

/** What a route asks about: the model's settings, the request, the tool, the body it came from, and
 * who asks. */
type Asking = {
  config: AiConfig;
  request: ModelRequest;
  tool: AiTool;
  body: JsonValue | undefined;
  asker: Asker;
};

// Asks the model, and once more if the tool can't use the first answer.
async function askForReply({ config, request, tool, body, asker }: Asking): Promise<Reply> {
  const first = await askForText(config, request, asker);
  if (typeof first !== 'string') return first;
  const reply = tool.toReply(first, body);
  if (!('problem' in reply)) return reply;
  const second = await askForText(config, askAgain(request, first, reply.problem), asker);
  // When asking again fails, like a busy provider, the first words are still better than none.
  if (typeof second !== 'string') return tool.toReplyAnyway?.(first, body) ?? second;
  const secondReply = tool.toReply(second, body);
  if (!('problem' in secondReply)) return secondReply;
  writeProblem('bad-answer', secondReply.problem);
  return tool.toReplyAnyway?.(second, body) ?? BAD_ANSWER;
}

/** The answer when the caller may not ask now: 429 with the limit's word, like `too-many`. */
export function limitReply(problem: string): Reply {
  return { status: 429, body: { error: problem } };
}

/** The route of one AI tool: checks the limits first, so reading a big project costs nothing once they are
 * used up, asks the model, and asks once more, told what was wrong, when the tool can't use its words. */
export function makeAiRoute(config: AiConfig, limit: AiLimit, tool: AiTool): Handler {
  return async ({ body, callerAddress, hungUp }) => {
    const problem = limit.checkLimit(callerAddress);
    if (problem !== undefined) return limitReply(problem);
    const request = tool.toRequest(body);
    if (request === undefined) return BAD_REQUEST;
    const asker = { hungUp, takeCall: limit.takeCall };
    return askForReply({ config, request, tool, body, asker });
  };
}

/** The reply of a tool that shows the model's words as they are: `{ answer }`. */
export function replyWithAnswer(text: string): Reply {
  return { status: 200, body: { answer: text } };
}
