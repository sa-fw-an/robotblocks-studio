import { setTimeout as wait } from 'node:timers/promises';
import { fieldOf } from '../json.ts';
import type { AiConfig } from './ai-config.ts';
import { anthropicCall, isAnthropicCutShort, readAnthropicText } from './anthropic-style.ts';
import type { ModelAnswer, ModelProblem, ModelRequest, ProviderCall } from './model-types.ts';
import { isOpenAiCutShort, openAiCall, readOpenAiText } from './openai-style.ts';

// A model that thinks first, or one on a laptop like in Ollama, can take this long for one answer.
const MODEL_WAIT_MS = 180_000;
// With a backup model to turn to, a silent first model is given up on sooner, so nobody waits minutes.
const WAIT_BEFORE_BACKUP_MS = 45_000;

// A free tier that is busy for this minute often says when to come back. A short wait is asked once
// more, so the app's second ask, like a fix for a program it can't read, still gets an answer.
const MOST_BUSY_WAIT_SECONDS = 40;
const TOO_MANY_REQUESTS = 429;

// The error codes and types that mean the account has no credit or quota left: OpenAI's codes,
// and Anthropic's type. Asking again never helps with these.
const NO_CREDIT_ERRORS = [
  'insufficient_quota',
  'credit_balance_exhausted',
  'billing_hard_limit_reached',
  'billing_error',
];
// 402 Payment Required: Anthropic's billing error, and OpenRouter's "no credits left".
const PAYMENT_REQUIRED = 402;

// Whether a provider's error body says the account has run out, by `error.code` or `error.type`.
function saysNoCredit(errorBody: unknown): boolean {
  const error = fieldOf(errorBody, 'error');
  return [fieldOf(error, 'code'), fieldOf(error, 'type')].some(
    (word) => typeof word === 'string' && NO_CREDIT_ERRORS.includes(word),
  );
}

function problemOf(status: number, errorBody: unknown): ModelProblem {
  if (status === PAYMENT_REQUIRED || saysNoCredit(errorBody)) return 'no-credit';
  if (status === 401 || status === 403) return 'bad-key';
  if (status === 404) return 'model-not-found';
  // Free tiers answer 429 when one caller asks too much, and 503 when everyone does.
  if (status === 429 || status === 503) return 'provider-busy';
  if (status >= 400 && status < 500) return 'refused';
  return 'provider-down';
}

// No network, a wrong address and a provider too slow to answer all mean the same: it is down.
async function send(
  call: ProviderCall,
  waitMs: number,
  hungUp: AbortSignal,
): Promise<Response | undefined> {
  try {
    return await fetch(call.url, {
      method: 'POST',
      headers: call.headers,
      body: JSON.stringify(call.body),
      signal: AbortSignal.any([AbortSignal.timeout(waitMs), hungUp]),
    });
  } catch {
    return undefined;
  }
}

// The seconds a busy provider asks to wait (the Retry-After header), or undefined when it says none,
// or a wait too long to keep the app waiting.
function busyWaitSeconds(response: Response): number | undefined {
  if (response.status !== TOO_MANY_REQUESTS) return undefined;
  const seconds = Number(response.headers.get('retry-after') ?? '');
  if (!Number.isFinite(seconds) || seconds <= 0 || seconds > MOST_BUSY_WAIT_SECONDS)
    return undefined;
  return seconds;
}

// Waits this long, or until the caller hangs up.
async function waitUnlessHungUp(ms: number, hungUp: AbortSignal): Promise<void> {
  try {
    await wait(ms, undefined, { signal: hungUp });
  } catch {
    // Hanging up only ends the wait: the ask after it sees the signal and stops.
  }
}

// Sends the call, and once more after the wait a busy provider asks for, if it is short.
async function sendWaitingIfBusy(
  call: ProviderCall,
  waitMs: number,
  hungUp: AbortSignal,
): Promise<Response | undefined> {
  const response = await send(call, waitMs, hungUp);
  const seconds = response === undefined ? undefined : busyWaitSeconds(response);
  if (seconds === undefined) return response;
  await waitUnlessHungUp(seconds * 1_000, hungUp);
  return send(call, waitMs, hungUp);
}

async function readAnswer(response: Response | undefined): Promise<unknown> {
  try {
    return await response?.json();
  } catch {
    // A body that is not JSON is an answer of the wrong shape.
    return undefined;
  }
}

// Asks one model, in its provider's style, and gives its answer as text, or why there is none.
async function askOneModel(
  config: AiConfig,
  request: ModelRequest,
  waitMs: number,
  hungUp: AbortSignal,
): Promise<ModelAnswer> {
  const isAnthropic = config.style === 'anthropic';
  const response = await sendWaitingIfBusy(
    isAnthropic ? anthropicCall(config, request) : openAiCall(config, request),
    waitMs,
    hungUp,
  );
  const answer = await readAnswer(response);
  if (hungUp.aborted) return { problem: 'stopped', detail: 'the caller hung up' };
  if (response === undefined) return { problem: 'provider-down', detail: 'no answer in time' };
  // The error body is read only to name the problem: it is never written out or sent on.
  if (!response.ok) {
    return {
      problem: problemOf(response.status, answer),
      detail: `HTTP ${String(response.status)}`,
    };
  }
  // A thinking model can spend the whole limit thinking: half a sentence is not shown as an answer.
  if (isAnthropic ? isAnthropicCutShort(answer) : isOpenAiCutShort(answer)) {
    return { problem: 'too-long', detail: 'the answer ran out of tokens' };
  }
  const text = isAnthropic ? readAnthropicText(answer) : readOpenAiText(answer);
  if (text === undefined || text.trim() === '') {
    return { problem: 'bad-answer', detail: 'no words in the answer' };
  }
  return { text: text.trim() };
}

/** Asks the configured model, and the backup model when the first is busy or down, and gives the answer
 * as text, or why there is none. When `hungUp` aborts, the call to the model stops at once. */
export async function askModel(
  config: AiConfig,
  request: ModelRequest,
  hungUp: AbortSignal,
): Promise<ModelAnswer> {
  if (config.backupModel === undefined) return askOneModel(config, request, MODEL_WAIT_MS, hungUp);
  const answer = await askOneModel(config, request, WAIT_BEFORE_BACKUP_MS, hungUp);
  const needsBackup =
    'problem' in answer &&
    (answer.problem === 'provider-busy' || answer.problem === 'provider-down');
  if (!needsBackup) return answer;
  return askOneModel({ ...config, model: config.backupModel }, request, MODEL_WAIT_MS, hungUp);
}
