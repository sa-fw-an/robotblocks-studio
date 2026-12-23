import { fieldOf } from '../json.ts';
import type { AiProvider } from './ai-config.ts';
import type { ModelRequest, ProviderCall } from './model-types.ts';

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
  // A thinking model's thinking counts towards the answer limit and can use it all up, so a model
  // that thinks gets no limit: the tool's rules keep its words short.
  const isThinking = effort !== undefined && effort !== 'none';
  const body = isThinking
    ? { model: config.model, messages }
    : { model: config.model, messages, [config.tokensField]: request.maxTokens };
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
