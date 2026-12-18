import { isPlainObject } from '@rbs/plugin-api';
import type { PlainObject, PlainValue, PluginApi } from '@rbs/plugin-api';
import type { ServerCheckService } from '../server-check/services';

// The server waits up to 180 seconds for the model, and may ask it twice when the first answer is
// unusable, so this leaves it time for both.
const ANSWER_WAIT_MS = 370_000;

// The server's safe word for each problem, and this plugin's text key that explains it.
const PROBLEM_KEYS: Readonly<Record<string, string>> = {
  'too-many': 'tooMany',
  'too-many-today': 'tooManyToday',
  'all-used-today': 'allUsedToday',
  'bad-request': 'badRequest',
  'bad-key': 'badKey',
  'model-not-found': 'modelNotFound',
  'provider-busy': 'providerBusy',
  refused: 'refused',
  'provider-down': 'providerDown',
  'bad-answer': 'badAnswer',
  'too-long': 'tooLong',
  'no-credit': 'noCredit',
};

/** What an AI route answered: its JSON, or words that say why there is no answer, ready to show. */
export type AiAnswer =
  { isAnswered: true; answer: PlainObject } | { isAnswered: false; words: string };

// Any code this plugin has no words for, like `no-answer`, gives the no-answer words.
function problemWords(api: PluginApi, error: string): string {
  const key = Object.hasOwn(PROBLEM_KEYS, error) ? PROBLEM_KEYS[error] : undefined;
  return api.text.find(`problems.${key ?? 'noAnswer'}`);
}

/** Asks one AI route of the server, like `/ai/debug`, once the server says it has the ai feature. Never throws. */
export async function askAi(api: PluginApi, route: string, body: PlainObject): Promise<AiAnswer> {
  const serverCheck = api.services.get<ServerCheckService>('server-check');
  const check = await serverCheck.checkFeature('ai');
  if (!check.isOn) return { isAnswered: false, words: serverCheck.whyOff(check.reason) };
  const answer = await serverCheck.call(route, { body, waitMs: ANSWER_WAIT_MS });
  if (!answer.isOk) return { isAnswered: false, words: problemWords(api, answer.error) };
  // The server's answer comes from outside the app: it is only shown as text, never run.
  const value = answer.value as PlainValue;
  if (!isPlainObject(value)) return { isAnswered: false, words: problemWords(api, 'no-answer') };
  return { isAnswered: true, answer: value };
}
