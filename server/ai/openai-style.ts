import type { AiConfig } from './ai-config.ts';
import { fieldOf } from './json-fields.ts';
import type { ModelRequest, ProviderCall } from './model-types.ts';

/** A Chat Completions call, as OpenAI, Groq, OpenRouter, Ollama, LM Studio and vLLM all take it. */
export function openAiCall(config: AiConfig, request: ModelRequest): ProviderCall {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  // A local provider, like Ollama, needs no key.
  if (config.apiKey !== '') headers.authorization = `Bearer ${config.apiKey}`;
  const messages = [
    { role: 'system', content: request.system },
    ...request.messages.map((message) => ({ role: message.role, content: message.text })),
  ];
  const body = { model: config.model, messages, [config.tokensField]: request.maxTokens };
  return {
    url: `${config.baseUrl}/chat/completions`,
    headers,
    body:
      config.reasoningEffort === undefined
        ? body
        : { ...body, reasoning_effort: config.reasoningEffort },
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
