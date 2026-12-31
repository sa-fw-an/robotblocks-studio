import { setTimeout as wait } from 'node:timers/promises';
import { fieldOf } from '../json.ts';
import type { AiConfig, AiProvider } from './ai-config.ts';
import type { Asker } from './ai-limits.ts';
import { anthropicCall, isAnthropicCutShort, readAnthropicText } from './anthropic-style.ts';
import type { ModelAnswer, ModelProblem, ModelRequest, ProviderCall } from './model-types.ts';
import { endRest, isResting, startRest } from './model-rest.ts';
import { isOpenAiCutShort, openAiCall, readOpenAiText } from './openai-style.ts';

// A model that thinks first, or one on a laptop like in Ollama, can take this long for one answer.
const MODEL_WAIT_MS = 180_000;
// With another model to turn to, a silent one is given up on sooner, so nobody waits minutes.
const WAIT_BEFORE_OTHER_MS = 45_000;
// The problems that last a while, so the model rests.
const NEEDS_REST: readonly ModelProblem[] = ['provider-busy', 'provider-down', 'no-credit'];
// The problems another model may not have: also an answer that ran out of tokens, or had no words.
const ANOTHER_HELPS: readonly ModelProblem[] = [...NEEDS_REST, 'too-long', 'bad-answer'];

// A free tier that is busy for this minute often says when to come back. A short wait is asked once
// more, so the app's second ask, like a fix for a program it can't read, still gets an answer.
const MOST_BUSY_WAIT_MS = 40_000;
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
  { hungUp, timeUp }: Asker,
): Promise<Response | undefined> {
  try {
    return await fetch(call.url, {
      method: 'POST',
      headers: call.headers,
      body: JSON.stringify(call.body),
      // A provider never sends calls elsewhere, and the key must not follow one that does.
      redirect: 'error',
      signal: AbortSignal.any([AbortSignal.timeout(waitMs), hungUp, timeUp]),
    });
  } catch {
    return undefined;
  }
}

// The wait in the headers, in milliseconds: `retry-after-ms` is the exact one, and `Retry-After` holds seconds or a date.
function askedWaitMs(headers: Headers): number {
  const exact = Number.parseFloat(headers.get('retry-after-ms') ?? '');
  if (exact > 0) return exact;
  const retryAfter = headers.get('retry-after') ?? '';
  const seconds = Number(retryAfter);
  return Number.isNaN(seconds) ? Date.parse(retryAfter) - Date.now() : seconds * 1_000;
}

// The wait a busy provider asks for, or undefined when it says none, or one too long to keep the app waiting.
function busyWaitMs(response: Response): number | undefined {
  if (response.status !== TOO_MANY_REQUESTS) return undefined;
  const ms = askedWaitMs(response.headers);
  return ms > 0 && ms <= MOST_BUSY_WAIT_MS ? ms : undefined;
}

// Waits this long, or until the caller hangs up or the time for the ask is up.
async function waitUnlessOver(ms: number, { hungUp, timeUp }: Asker): Promise<void> {
  try {
    await wait(ms, undefined, { signal: AbortSignal.any([hungUp, timeUp]) });
  } catch {
    // This only ends the wait: the ask after it sees the signal and stops.
  }
}

/** How one model is asked: how long to wait for it, and whether to wait and ask again when it is busy. */
type Patience = { waitMs: number; waitsIfBusy: boolean };
const LAST: Patience = { waitMs: MODEL_WAIT_MS, waitsIfBusy: true };

// Never more than half the time for the ask, so another model still has time to answer.
function beforeAnother({ secondsPerAsk }: Asker): Patience {
  const halfMs = (secondsPerAsk * 1_000) / 2;
  return { waitMs: Math.min(WAIT_BEFORE_OTHER_MS, halfMs), waitsIfBusy: false };
}

// Sends the call, and once more after the wait a busy provider asks for, if it is short.
async function sendWaitingIfBusy(
  call: ProviderCall,
  { waitMs, waitsIfBusy }: Patience,
  asker: Asker,
): Promise<Response | undefined> {
  const response = await send(call, waitMs, asker);
  const askedMs = response === undefined || !waitsIfBusy ? undefined : busyWaitMs(response);
  if (askedMs === undefined) return response;
  await waitUnlessOver(askedMs, asker);
  return asker.takeCall() ? send(call, waitMs, asker) : response;
}

// A body that is not JSON is an answer of the wrong shape; one that ends in any other error stopped midway.
async function readAnswer(response: Response | undefined) {
  try {
    return { answer: await response?.json(), isCut: false };
  } catch (error) {
    return { answer: undefined, isCut: !(error instanceof SyntaxError) };
  }
}

// Some models write their thinking into the answer. Only at its start: later on, a tag may be part of a program's own text.
const THINKING = /^(?:\s*<think>[\s\S]*?<\/think>)+/;

// The words of a provider's good answer, or why there are none to show.
function readWords({ style }: AiProvider, answer: unknown): ModelAnswer {
  const isAnthropic = style === 'anthropic';
  // A thinking model can spend the whole limit thinking: half a sentence is not shown as an answer.
  if (isAnthropic ? isAnthropicCutShort(answer) : isOpenAiCutShort(answer)) {
    return { problem: 'too-long', detail: 'the answer ran out of tokens' };
  }
  const words = isAnthropic ? readAnthropicText(answer) : readOpenAiText(answer);
  const text = words?.replace(THINKING, '').trim();
  if (text === undefined || text === '') {
    return { problem: 'bad-answer', detail: 'no words in the answer' };
  }
  return { text };
}

const OUT_OF_TIME: ModelAnswer = { problem: 'provider-down', detail: 'out of time for this ask' };

// Asks one model, in its provider's style, and gives its answer as text, or why there is none.
async function askOneModel(
  provider: AiProvider,
  request: ModelRequest,
  patience: Patience,
  asker: Asker,
): Promise<ModelAnswer> {
  if (!asker.takeCall()) return { problem: 'all-used-today', detail: 'AI_DAILY_TOTAL' };
  const makeCall = provider.style === 'anthropic' ? anthropicCall : openAiCall;
  const call = makeCall(provider, request);
  const response = await sendWaitingIfBusy(call, patience, asker);
  const { answer, isCut } = await readAnswer(response);
  if (asker.hungUp.aborted) return { problem: 'stopped', detail: 'the caller hung up' };
  if (asker.timeUp.aborted) return OUT_OF_TIME;
  if (response === undefined) return { problem: 'provider-down', detail: 'no answer in time' };
  // The error body is read only to name the problem: it is never written out or sent on.
  if (!response.ok) {
    return {
      problem: problemOf(response.status, answer),
      detail: `HTTP ${String(response.status)}`,
    };
  }
  if (isCut) return { problem: 'provider-down', detail: 'the answer stopped midway' };
  return readWords(provider, answer);
}

// The models that rest go last: they are asked only when no other could answer.
function inAskingOrder(config: AiConfig): AiProvider[] {
  const ready = config.filter((provider) => !isResting(provider));
  return [...ready, ...config.filter((provider) => !ready.includes(provider))];
}

/** Asks the models, best first, until one can answer now, and gives the answer as text, or why there
 * is none. When its asker hangs up or the time is up, the call to the model stops at once. */
export async function askModel(
  config: AiConfig,
  request: ModelRequest,
  asker: Asker,
): Promise<ModelAnswer> {
  const providers = inAskingOrder(config);
  const last = providers.pop() ?? config[0];
  for (const provider of providers) {
    const answer = await askOneModel(provider, request, beforeAnother(asker), asker);
    if ('text' in answer) endRest(provider);
    if ('text' in answer || !ANOTHER_HELPS.includes(answer.problem)) return answer;
    // Cut short by the time, not by its own silence, so it doesn't rest.
    if (asker.timeUp.aborted) return answer;
    if (NEEDS_REST.includes(answer.problem)) startRest(provider);
    // For whoever runs the server; it never holds the key.
    process.stderr.write(
      `ai: asking the next model, as ${provider.model} is ${answer.problem} (${answer.detail})\n`,
    );
  }
  const answer = await askOneModel(last, request, LAST, asker);
  if ('text' in answer) endRest(last);
  return answer;
}
