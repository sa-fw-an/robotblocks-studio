import { isPlainObject } from '@rbs/plugin-api';
import type { PlainObject, PlainValue, PluginApi } from '@rbs/plugin-api';
import type { ServerCheckService } from '../server-check/services';

// The server waits up to 60 seconds for the model, and may ask it twice when the first answer is
// unusable, so this leaves it time for both.
const ANSWER_WAIT_MS = 130_000;

// The server's safe word for each problem, and this plugin's text key that explains it.
const PROBLEM_KEYS: Readonly<Record<string, string>> = {
  'too-many': 'tooMany',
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

function problemWords(api: PluginApi, answer: PlainValue | undefined): string {
  const error = isPlainObject(answer) ? answer.error : undefined;
  const isKnown = typeof error === 'string' && Object.hasOwn(PROBLEM_KEYS, error);
  return api.text.find(`problems.${isKnown ? (PROBLEM_KEYS[error] ?? '') : 'noAnswer'}`);
}

async function post(url: string, body: PlainObject) {
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(ANSWER_WAIT_MS),
    });
    // The server's answer comes from outside the app: it is only shown as text, never run.
    return { isOk: response.ok, json: (await response.json()) as PlainValue };
  } catch {
    // No server, a timeout and broken JSON all mean the same here: no answer.
    return { isOk: false, json: undefined };
  }
}

/** Asks one AI route of the server, like `/ai/debug`, once the server says it has the ai feature. Never throws. */
export async function askAi(api: PluginApi, route: string, body: PlainObject): Promise<AiAnswer> {
  const serverCheck = api.services.get<ServerCheckService>('server-check');
  const check = await serverCheck.checkFeature('ai');
  if (!check.isOn) return { isAnswered: false, words: serverCheck.whyOff(check.reason) };
  const { isOk, json } = await post(`${check.address}${route}`, body);
  if (!isOk || !isPlainObject(json)) return { isAnswered: false, words: problemWords(api, json) };
  return { isAnswered: true, answer: json };
}
