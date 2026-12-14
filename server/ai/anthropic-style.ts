import type { AiConfig } from './ai-config.ts';
import { fieldOf } from './json-fields.ts';
import type { ModelRequest, ProviderCall } from './model-types.ts';

// The Messages API version this call is written for. Anthropic needs it in every call.
const ANTHROPIC_VERSION = '2026-10-21';

/** A Messages call, as Anthropic takes it: the rules go in `system`, not in a message. */
export function anthropicCall(config: AiConfig, request: ModelRequest): ProviderCall {
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    'anthropic-version': ANTHROPIC_VERSION,
  };
  if (config.apiKey !== '') headers['x-api-key'] = config.apiKey;
  return {
    url: `${config.baseUrl}/messages`,
    headers,
    body: {
      model: config.model,
      max_tokens: request.maxTokens,
      system: request.system,
      messages: request.messages.map((message) => ({
        role: message.role,
        content: message.text,
      })),
    },
  };
}

/** The answer's words, joined from its `text` blocks, or undefined when the answer has another shape. */
export function readAnthropicText(answer: unknown): string | undefined {
  const content = fieldOf(answer, 'content');
  if (!Array.isArray(content)) return undefined;
  const texts = content
    .filter((block) => fieldOf(block, 'type') === 'text')
    .map((block) => fieldOf(block, 'text'))
    .filter((text) => typeof text === 'string');
  return texts.length === 0 ? undefined : texts.join('\n');
}

/** True when the answer stopped because it ran out of tokens (`stop_reason` is `max_tokens`), so its words are cut short. */
export function isAnthropicCutShort(answer: unknown): boolean {
  return fieldOf(answer, 'stop_reason') === 'max_tokens';
}
