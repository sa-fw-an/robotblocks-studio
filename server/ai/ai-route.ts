import { TOO_MANY } from '../json.ts';
import type { JsonValue, Reply } from '../json.ts';
import type { Handler } from '../routes.ts';
import type { AiConfig } from './ai-config.ts';
import { askModel } from './ask-model.ts';
import type { ModelRequest } from './model-types.ts';

const BAD_REQUEST: Reply = { status: 400, body: { error: 'bad-request' } };

/** What a tool makes of the model's words: the reply, or what is wrong with them, to ask the model once more. */
type ToolReply = Reply | { problem: string };

/** One AI tool's part of a route: what to ask the model for a body, or undefined when the body is wrong;
 * and the reply for the model's words. */
export type AiTool = {
  toRequest(body: JsonValue | undefined): ModelRequest | undefined;
  toReply(text: string): ToolReply;
  // The reply for words still wrong after asking again, when the app can show them anyway; without it, the problem.
  toReplyAnyway?(text: string): Reply;
};

const BAD_ANSWER: Reply = { status: 502, body: { error: 'bad-answer' } };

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

// The model's words, or the 502 reply for why there are none.
async function askForText(config: AiConfig, request: ModelRequest): Promise<string | Reply> {
  const answer = await askModel(config, request);
  if ('text' in answer) return answer.text;
  writeProblem(answer.problem, answer.detail);
  return { status: 502, body: { error: answer.problem } };
}

// Asks the model, and once more if the tool can't use the first answer.
async function askForReply(config: AiConfig, request: ModelRequest, tool: AiTool): Promise<Reply> {
  const first = await askForText(config, request);
  if (typeof first !== 'string') return first;
  const reply = tool.toReply(first);
  if (!('problem' in reply)) return reply;
  const second = await askForText(config, askAgain(request, first, reply.problem));
  // When asking again fails, like a busy provider, the first words are still better than none.
  if (typeof second !== 'string') return tool.toReplyAnyway?.(first) ?? second;
  const secondReply = tool.toReply(second);
  if (!('problem' in secondReply)) return secondReply;
  writeProblem('bad-answer', secondReply.problem);
  return tool.toReplyAnyway?.(second) ?? BAD_ANSWER;
}

/** The route of one AI tool: it checks the caller's limit and the body, asks the model, and replies.
 * When the tool can't use the model's words, the model is asked once more, told what was wrong. */
export function makeAiRoute(
  config: AiConfig,
  isAllowed: (callerAddress: string) => boolean,
  tool: AiTool,
): Handler {
  return async ({ body, callerAddress }) => {
    if (!isAllowed(callerAddress)) return TOO_MANY;
    const request = tool.toRequest(body);
    if (request === undefined) return BAD_REQUEST;
    return askForReply(config, request, tool);
  };
}

/** The reply of a tool that shows the model's words as they are: `{ answer }`. */
export function replyWithAnswer(text: string): Reply {
  return { status: 200, body: { answer: text } };
}
