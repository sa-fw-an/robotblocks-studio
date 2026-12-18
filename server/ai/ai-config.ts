import type { Environment } from '../config.ts';

/** How a provider expects to be called: `openai` is Chat Completions, which most providers copy; `anthropic` is Messages. */
type AiStyle = 'openai' | 'anthropic';

/** The openai style's name for the longest answer: most providers know only `max_tokens`; newer OpenAI models want `max_completion_tokens`. */
type TokensField = 'max_tokens' | 'max_completion_tokens';

/** Where the AI model is and how to call it. The key stays on the server: it is never written out or sent to the app. */
export type AiConfig = {
  baseUrl: string;
  apiKey: string;
  model: string;
  style: AiStyle;
  tokensField: TokensField;
  // How much a thinking model thinks first, sent as `reasoning_effort` in the openai style; undefined sends none.
  reasoningEffort: string | undefined;
  // The model asked instead, on the same provider, when the first one is busy; undefined asks none.
  backupModel: string | undefined;
};

// The values providers take for `reasoning_effort`; each provider takes some of them.
const REASONING_EFFORTS = ['none', 'minimal', 'low', 'medium', 'high'];

function readStyle(text: string | undefined): AiStyle {
  if (text === undefined || text.trim() === '') return 'openai';
  const style = text.trim();
  if (style === 'openai' || style === 'anthropic') return style;
  throw new Error(`AI_STYLE must be openai or anthropic, not "${style}"`);
}

function readTokensField(text: string | undefined): TokensField {
  if (text === undefined || text.trim() === '') return 'max_tokens';
  const field = text.trim();
  if (field === 'max_tokens' || field === 'max_completion_tokens') return field;
  throw new Error(`AI_TOKENS_FIELD must be max_tokens or max_completion_tokens, not "${field}"`);
}

function readReasoningEffort(text: string | undefined): string | undefined {
  if (text === undefined || text.trim() === '') return undefined;
  const effort = text.trim();
  if (REASONING_EFFORTS.includes(effort)) return effort;
  throw new Error(
    `AI_REASONING_EFFORT must be one of ${REASONING_EFFORTS.join(', ')}, not "${effort}"`,
  );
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
    tokensField: readTokensField(environment.AI_TOKENS_FIELD),
    reasoningEffort: readReasoningEffort(environment.AI_REASONING_EFFORT),
    backupModel: (environment.AI_BACKUP_MODEL ?? '').trim() || undefined,
  };
}
