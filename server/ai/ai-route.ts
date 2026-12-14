import type { JsonValue, Reply } from '../json.ts';
import type { Handler } from '../routes.ts';
import type { AiConfig } from './ai-config.ts';
import { askModel } from './ask-model.ts';
import type { ModelRequest } from './model-types.ts';

const TOO_MANY: Reply = { status: 429, body: { error: 'too-many' } };
const BAD_REQUEST: Reply = { status: 400, body: { error: 'bad-request' } };

/** One AI tool's part of a route: what to ask the model for a body, or undefined when the body is wrong;
 * and the reply for the model's words. */
export type AiTool = {
  toRequest(body: JsonValue | undefined): ModelRequest | undefined;
  toReply(text: string): Reply;
};

/** The route of one AI tool: it checks the caller's limit and the body, asks the model, and replies. */
export function makeAiRoute(
  config: AiConfig,
  isAllowed: (callerAddress: string) => boolean,
  tool: AiTool,
): Handler {
  return async ({ body, callerAddress }) => {
    if (!isAllowed(callerAddress)) return TOO_MANY;
    const request = tool.toRequest(body);
    if (request === undefined) return BAD_REQUEST;
    const answer = await askModel(config, request);
    if ('text' in answer) return tool.toReply(answer.text);
    // For whoever runs the server; it never holds the key.
    process.stderr.write(`ai: ${answer.problem} (${answer.detail})\n`);
    return { status: 502, body: { error: answer.problem } };
  };
}

/** The reply of a tool that shows the model's words as they are: `{ answer }`. */
export function replyWithAnswer(text: string): Reply {
  return { status: 200, body: { answer: text } };
}
