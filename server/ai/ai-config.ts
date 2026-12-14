import type { Environment } from '../config.ts';

/** How a provider expects to be called: `openai` is Chat Completions, which most providers copy; `anthropic` is Messages. */
type AiStyle = 'openai' | 'anthropic';

/** Where the AI model is and how to call it. The key stays on the server: it is never written out or sent to the app. */
export type AiConfig = { baseUrl: string; apiKey: string; model: string; style: AiStyle };

function readStyle(text: string | undefined): AiStyle {
  if (text === undefined || text.trim() === '') return 'openai';
  const style = text.trim();
  if (style === 'openai' || style === 'anthropic') return style;
  throw new Error(`AI_STYLE must be openai or anthropic, not "${style}"`);
}

/** The AI settings, or null while AI_BASE_URL or AI_MODEL is empty, so the ai feature stays off. */
export function readAiConfig(environment: Environment): AiConfig | null {
  const baseUrl = (environment.AI_BASE_URL ?? '').trim().replace(/\/+$/, '');
  const model = (environment.AI_MODEL ?? '').trim();
  if (baseUrl === '' || model === '') return null;
  return {
    baseUrl,
    // Local providers, like Ollama, need no key.
    apiKey: (environment.AI_API_KEY ?? '').trim(),
    model,
    style: readStyle(environment.AI_STYLE),
  };
}
