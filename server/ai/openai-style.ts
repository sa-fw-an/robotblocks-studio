import { fieldOf } from '../json.ts';
import type { AiProvider } from './ai-config.ts';
import type { ModelRequest, ProviderCall } from './model-types.ts';

// A thinking model's thinking counts towards the answer limit. This leaves room for a little thinking and an
// answer, and still fits a free tier that counts the limit itself, like Groq's.
const LEAST_THINKING_TOKENS = 3_000;

/** A Chat Completions call, as OpenAI, Groq, OpenRouter, Ollama, LM Studio and vLLM all take it. */
export function openAiCall(config: AiProvider, request: ModelRequest): ProviderCall {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  // A local provider, like Ollama, needs no key.
  if (config.apiKey !== '') headers.authorization = `Bearer ${config.apiKey}`;
  const messages = [
    { role: 'system', content: request.system },
    ...request.messages.map((message) => ({ role: message.role, content: message.text })),
  ];
  const effort = config.reasoningEffort;
  const isThinking = effort !== undefined && effort !== 'none';
  // Never without a limit: an answer that goes on and on is paid for too.
  const mostTokens = isThinking
    ? Math.max(request.maxTokens, LEAST_THINKING_TOKENS)
    : request.maxTokens;
  const body = { model: config.model, messages, [config.tokensField]: mostTokens };
  return {
    url: `${config.baseUrl}/chat/completions`,
    headers,
    body: effort === undefined ? body : { ...body, reasoning_effort: effort },
  };
}

/** The answer's words, from `choices[0].message.content`, or undefined when the answer has another shape. */
export function readOpenAiText(answer: unknown): string | undefined {
  const choices = fieldOf(answer, 'choices');
  if (!Array.isArray(choices)) return undefined;
  const content = fieldOf(fieldOf(choices[0], 'message'), 'content');
  return typeof content === 'string' ? content : undefined;
}

/** True when the answer stopped because it ran out of tokens (`finish_reason` is `length`), so its words are cut short. */
export function isOpenAiCutShort(answer: unknown): boolean {
  const choices = fieldOf(answer, 'choices');
  return Array.isArray(choices) && fieldOf(choices[0], 'finish_reason') === 'length';
}
