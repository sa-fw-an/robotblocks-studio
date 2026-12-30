import type { OffReason, ServerCheckService } from '../server-check/services';
import { fieldsOf, textOr } from './read-fields';

// Long enough to send a big save file on a slow line, short enough that a lost server doesn't hang the page.
const ANSWER_WAIT_MS = 30_000;
// Every Planet route is under this path of the server.
const PLANET_PATH = '/api/github';

// The server's answer codes, and this plugin's text key under `problems` for each. Any other is `other`.
const PROBLEMS: Readonly<Record<number, string>> = {
  400: 'badInput',
  401: 'signIn',
  403: 'wrongKey',
  404: 'notFound',
  413: 'tooBig',
  429: 'tooMany',
  // The way to the server broke, so it may have done the work or not.
  502: 'noAnswer',
  503: 'tooMany',
  504: 'noAnswer',
  507: 'full',
};

/** The text key for a project only its maker can open. */
export const NOT_SHARED = 'problems.notShared';

// What a route says went wrong, more exactly than a status can, and the text key for it.
const CODE_PROBLEMS: Readonly<Record<string, string>> = {
  'bad-username': 'problems.badUsername',
  'short-password': 'problems.shortPassword',
  'username-taken': 'problems.usernameTaken',
  'easy-password': 'problems.easyPassword',
  'wrong-name-or-password': 'problems.wrongPassword',
  'wrong-name-or-code': 'problems.wrongCode',
  'too-many-tries': 'problems.tooManyTries',
  'not-shared': NOT_SHARED,
  'hidden-by-moderator': 'problems.hiddenByModerator',
  'no-playlist': 'problems.noPlaylist',
  'no-name': 'problems.badInput',
  'playlist-name-taken': 'problems.playlistNameTaken',
  'playlist-full': 'problems.playlistFull',
  'too-many-playlists': 'problems.tooManyPlaylists',
};

/** A call's answer: its value, or a text key under `problems` that says what went wrong. */
export type Answer<Value> = { isOk: true; value: Value } | { isOk: false; problem: string };

/** One call to Planet: its path after `/api/github`, like `/allRepos?page=1`, a JSON body for POST or PUT, and the
 * signed-in person's token for what only they may do. */
export type PlanetCall = {
  path: string;
  method?: 'GET' | 'POST' | 'PUT';
  body?: object;
  token?: string;
  cache?: RequestCache;
};

/** The text key for a task that needs the person to sign in first, or again. */
export const SIGN_IN = 'problems.signIn';

/** The text key for a project that is not on Planet, or not any more. */
export const NOT_FOUND = 'problems.notFound';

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

// The save or its project is what is wrong, so the same call can't go well later.
const LASTING_PROBLEMS = ['problems.badInput', 'problems.wrongKey', NOT_FOUND, 'problems.tooBig'];

/** True when the server refused a call in a way that sending it again would not help. */
export function isRefusedForGood(problem: string): boolean {
  return LASTING_PROBLEMS.includes(problem);
}

/** The address Planet's routes start with, like `http://localhost:8787/api/github`, or the text key that says why there is none. */
async function findPlanetAddress(server: ServerCheckService): Promise<Answer<string>> {
  const check = await server.checkFeature('planet');
  if (check.isOn) return { isOk: true, value: `${check.address}${PLANET_PATH}` };
  return { isOk: false, problem: OFF_PROBLEMS[check.reason] };
}

function optionsFor({ method = 'GET', body, token, cache }: PlanetCall): RequestInit {
  const headers = {
    ...(token === undefined ? {} : { authorization: `Bearer ${token}` }),
    ...(body === undefined ? {} : { 'content-type': 'application/json' }),
  };
  const signal = AbortSignal.timeout(ANSWER_WAIT_MS);
  const text = body === undefined ? undefined : JSON.stringify(body);
  return { method, signal, headers, body: text, cache };
}

async function readCode(response: Response): Promise<string> {
  try {
    const answer: unknown = await response.json();
    return textOr(fieldsOf(answer)?.error, '');
  } catch {
    // A refusal need not be JSON; its status then says enough.
    return '';
  }
}

async function problemOf(response: Response): Promise<string> {
  const exact = CODE_PROBLEMS[await readCode(response)];
  return exact ?? `problems.${PROBLEMS[response.status] ?? 'other'}`;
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
    if (!response.ok) return { isOk: false, problem: await problemOf(response) };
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
  } catch (error) {
    // Words that are not JSON came whole; any other error means the answer broke off on its way.
    const isWhole = error instanceof SyntaxError;
    return { isOk: false, problem: isWhole ? 'problems.other' : NO_ANSWER };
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
