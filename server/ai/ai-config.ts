import type { Environment } from '../config.ts';

/** How a provider expects to be called: `openai` is Chat Completions, which most providers copy; `anthropic` is Messages. */
type AiStyle = 'openai' | 'anthropic';

/** The openai style's name for the longest answer: most providers know only `max_tokens`; newer OpenAI models want `max_completion_tokens`. */
type TokensField = 'max_tokens' | 'max_completion_tokens';

/** One AI model: where it is and how to call it. The key stays on the server: it is never written out or sent to the app. */
export type AiProvider = {
  baseUrl: string;
  apiKey: string;
  model: string;
  style: AiStyle;
  tokensField: TokensField;
  // How much a thinking model thinks first, sent as `reasoning_effort` in the openai style; undefined sends none.
  reasoningEffort: string | undefined;
};

/** The models to ask, best first: each backup is asked when the ones before it are busy, used up, down or slow. */
export type AiConfig = readonly [AiProvider, ...AiProvider[]];

// The start of each backup's settings, in the order they are asked. Three keep the longest wait under the app's own.
const BACKUP_PREFIXES = ['AI_BACKUP', 'AI_BACKUP_2', 'AI_BACKUP_3'];

// The values providers take for `reasoning_effort`; each provider takes some of them.
const REASONING_EFFORTS = ['none', 'minimal', 'low', 'medium', 'high'];

function readText(text: string | undefined): string {
  return (text ?? '').trim();
}

function readAddress(text: string | undefined): string {
  return readText(text).replace(/\/+$/, '');
}

function readStyle(environment: Environment, name: string): AiStyle | undefined {
  const style = readText(environment[name]);
  if (style === '') return undefined;
  if (style === 'openai' || style === 'anthropic') return style;
  throw new Error(`${name} must be openai or anthropic, not "${style}"`);
}

function readTokensField(environment: Environment, name: string): TokensField | undefined {
  const field = readText(environment[name]);
  if (field === '') return undefined;
  if (field === 'max_tokens' || field === 'max_completion_tokens') return field;
  throw new Error(`${name} must be max_tokens or max_completion_tokens, not "${field}"`);
}

function readReasoningEffort(environment: Environment, name: string): string | undefined {
  const effort = readText(environment[name]);
  if (effort === '') return undefined;
  if (REASONING_EFFORTS.includes(effort)) return effort;
  throw new Error(`${name} must be one of ${REASONING_EFFORTS.join(', ')}, not "${effort}"`);
}

// The first provider's key is only for its own address, so a backup at another address must bring its own.
function readBackupPlace(environment: Environment, prefix: string, first: AiProvider) {
  const baseUrl = readAddress(environment[`${prefix}_BASE_URL`]);
  const apiKey = readText(environment[`${prefix}_API_KEY`]);
  if (baseUrl === '' || baseUrl === first.baseUrl) {
    return { baseUrl: first.baseUrl, apiKey: apiKey === '' ? first.apiKey : apiKey };
  }
  if (apiKey === '') throw new Error(`${prefix}_BASE_URL needs ${prefix}_API_KEY, its own key`);
  return { baseUrl, apiKey };
}

function readBackup(
  environment: Environment,
  prefix: string,
  first: AiProvider,
): AiProvider | undefined {
  const model = readText(environment[`${prefix}_MODEL`]);
  if (model === '') {
    if (readAddress(environment[`${prefix}_BASE_URL`]) === '') return undefined;
    throw new Error(`${prefix}_BASE_URL needs ${prefix}_MODEL, the model to ask there`);
  }
  return {
    ...readBackupPlace(environment, prefix, first),
    model,
    style: readStyle(environment, `${prefix}_STYLE`) ?? first.style,
    tokensField: readTokensField(environment, `${prefix}_TOKENS_FIELD`) ?? first.tokensField,
    reasoningEffort:
      readReasoningEffort(environment, `${prefix}_REASONING_EFFORT`) ?? first.reasoningEffort,
  };
}

/** The AI settings, or null while AI_BASE_URL or AI_MODEL is empty, so the ai feature stays off. A backup
 * setting left empty means the same as the first provider's. */
export function readAiConfig(environment: Environment): AiConfig | null {
  const baseUrl = readAddress(environment.AI_BASE_URL);
  const model = readText(environment.AI_MODEL);
  if (baseUrl === '' || model === '') return null;
  const first: AiProvider = {
    baseUrl,
    // Local providers, like Ollama, need no key.
    apiKey: readText(environment.AI_API_KEY),
    model,
    style: readStyle(environment, 'AI_STYLE') ?? 'openai',
    tokensField: readTokensField(environment, 'AI_TOKENS_FIELD') ?? 'max_tokens',
    reasoningEffort: readReasoningEffort(environment, 'AI_REASONING_EFFORT'),
  };
  const backups = BACKUP_PREFIXES.map((prefix) => readBackup(environment, prefix, first));
  return [first, ...backups.filter((backup) => backup !== undefined)];
}
