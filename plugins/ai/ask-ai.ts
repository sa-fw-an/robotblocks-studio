import { isPlainObject } from '@rbs/plugin-api';
import type { PlainObject, PlainValue, PluginApi } from '@rbs/plugin-api';
import type { ServerCheckService } from '../server-check/services';
import type { AskFailure } from './chat-history';

// The server answers within 360 seconds, whichever models it asks (`server/ai/ai-limits.ts`), so the
// learner gets its own answer: change both together.
const ANSWER_WAIT_MS = 370_000;

// The server's safe word for each problem, and this plugin's text key that explains it.
const PROBLEM_KEYS: Readonly<Record<string, string>> = {
  'too-many': 'tooMany',
  'too-many-today': 'tooManyToday',
  'all-used-today': 'allUsedToday',
  'bad-request': 'badRequest',
  'too-big': 'tooBig',
  'bad-key': 'badKey',
  'model-not-found': 'modelNotFound',
  'provider-busy': 'providerBusy',
  busy: 'providerBusy',
  refused: 'refused',
  'provider-down': 'providerDown',
  'bad-answer': 'badAnswer',
  'too-long': 'tooLong',
  'no-credit': 'noCredit',
};

// Problems that stay until the message or the server changes, or tomorrow comes.
const LASTING_PROBLEMS = [
  'too-many-today',
  'all-used-today',
  'bad-request',
  'too-big',
  'bad-key',
  'model-not-found',
  'refused',
  'too-long',
  'no-credit',
];

/** What an AI route answered: its JSON, or why there is no answer. */
export type AiAnswer = { answer: PlainObject } | AskFailure;

// Any code this plugin has no words for, like `no-answer`, gives the no-answer words.
function failureFor(api: PluginApi, error: string): AskFailure {
  const key = Object.hasOwn(PROBLEM_KEYS, error) ? PROBLEM_KEYS[error] : undefined;
  return {
    words: api.text.find(`problems.${key ?? 'noAnswer'}`),
    canTryAgain: !LASTING_PROBLEMS.includes(error),
  };
}

/** The failure for an answer that lacks what the app needs from it. */
export function badAnswer(api: PluginApi): AskFailure {
  return failureFor(api, 'bad-answer');
}

/** Asks one AI route of the server, like `/ai/debug`, once the server says it has the ai feature. When
 * `stop` aborts, it gives up, and the server stops the model. Never throws. */
export async function askAi(
  api: PluginApi,
  route: string,
  body: PlainObject,
  stop: AbortSignal,
): Promise<AiAnswer> {
  const serverCheck = api.services.get<ServerCheckService>('server-check');
  const check = await serverCheck.checkFeature('ai');
  if (!check.isOn) return { words: serverCheck.whyOff(check.reason), canTryAgain: true };
  const answer = await serverCheck.call(route, { body, waitMs: ANSWER_WAIT_MS, stop });
  if (!answer.isOk) return failureFor(api, answer.error);
  // The server's answer comes from outside the app: it is only shown as text, never run.
  const value = answer.value as PlainValue;
  if (!isPlainObject(value)) return failureFor(api, 'no-answer');
  return { answer: value };
}
