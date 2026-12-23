import type { OffReason, ServerCheckService } from '../server-check/services';

// Long enough to send a big save file on a slow line, short enough that a lost server doesn't hang the page.
const ANSWER_WAIT_MS = 30_000;
// Every Planet route is under this path of the server.
const PLANET_PATH = '/api/github';

// The server's answer codes, and this plugin's text key under `problems` for each. Any other is `other`.
const PROBLEMS: Readonly<Record<number, string>> = {
  400: 'badInput',
  403: 'wrongKey',
  404: 'notFound',
  413: 'tooBig',
  429: 'tooMany',
  503: 'tooMany',
  507: 'full',
};

/** A call's answer: its value, or a text key under `problems` that says what went wrong. */
export type Answer<Value> = { isOk: true; value: Value } | { isOk: false; problem: string };

/** One call to Planet: its path after `/api/github`, like `/allRepos?page=1`, and a JSON body for POST or PUT. */
export type PlanetCall = { path: string; method?: 'GET' | 'POST' | 'PUT'; body?: object };

/** The text key for when the server or this computer's network does not answer. */
export const NO_ANSWER = 'problems.noAnswer';

// The text key for each reason Planet can't be used.
const OFF_PROBLEMS: Readonly<Record<OffReason, string>> = {
  noAddress: 'problems.notConnected',
  noAnswer: NO_ANSWER,
  featureOff: 'problems.off',
};

/** True when the app has no server, or one without Planet: trying again would not help. */
export function isWithoutPlanet(problem: string): boolean {
  return problem === OFF_PROBLEMS.noAddress || problem === OFF_PROBLEMS.featureOff;
}

/** The address Planet's routes start with, like `http://localhost:8787/api/github`, or the text key that says why there is none. */
async function findPlanetAddress(server: ServerCheckService): Promise<Answer<string>> {
  const check = await server.checkFeature('planet');
  if (check.isOn) return { isOk: true, value: `${check.address}${PLANET_PATH}` };
  return { isOk: false, problem: OFF_PROBLEMS[check.reason] };
}

function optionsFor({ method = 'GET', body }: PlanetCall): RequestInit {
  const signal = AbortSignal.timeout(ANSWER_WAIT_MS);
  if (body === undefined) return { method, signal };
  return {
    method,
    signal,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  };
}

function problemOf(status: number): string {
  return `problems.${PROBLEMS[status] ?? 'other'}`;
}

/** Fetches one Planet route as a raw answer for pictures and zip files. Never throws. */
export async function fetchPlanet(
  server: ServerCheckService,
  call: PlanetCall,
): Promise<Answer<Response>> {
  const address = await findPlanetAddress(server);
  if (!address.isOk) return address;
  try {
    const response = await fetch(`${address.value}${call.path}`, optionsFor(call));
    if (!response.ok) return { isOk: false, problem: problemOf(response.status) };
    return { isOk: true, value: response };
  } catch {
    // No network, a timeout or a server that went away all mean the same here: no answer.
    return { isOk: false, problem: NO_ANSWER };
  }
}

/** Calls one Planet route and reads its JSON answer, which the caller checks before it uses it. Never throws. */
export async function askPlanet(
  server: ServerCheckService,
  call: PlanetCall,
): Promise<Answer<unknown>> {
  const answer = await fetchPlanet(server, call);
  if (!answer.isOk) return answer;
  try {
    const value: unknown = await answer.value.json();
    return { isOk: true, value };
  } catch {
    return { isOk: false, problem: 'problems.other' };
  }
}

/** An answer that came back but isn't what the route gives is a server problem too. */
export function checked<Value>(
  answer: Answer<unknown>,
  read: (value: unknown) => Value | undefined,
): Answer<Value> {
  if (!answer.isOk) return answer;
  const value = read(answer.value);
  if (value === undefined) return { isOk: false, problem: 'problems.other' };
  return { isOk: true, value };
}
