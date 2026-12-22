import type { ServerAnswer, ServerRequest } from './services';

// Any trouble before a usable answer arrives gives this one code.
const NO_ANSWER: ServerAnswer = { isOk: false, error: 'no-answer' };

// The answer comes from outside the app, so its error code is checked: `{ error: 'too-many' }`.
function errorOf(answer: unknown): string {
  if (typeof answer !== 'object' || answer === null || !('error' in answer)) return 'no-answer';
  return typeof answer.error === 'string' ? answer.error : 'no-answer';
}

// A call with a body sends JSON, as the server asks of every call that changes something.
function fetchOptions({ body, waitMs, stop }: ServerRequest): RequestInit {
  const timeout = AbortSignal.timeout(waitMs);
  const signal = stop === undefined ? timeout : AbortSignal.any([timeout, stop]);
  if (body === undefined) return { signal };
  return {
    signal,
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  };
}

/** Calls one route of the server at this address, and reads its JSON answer. Never throws. */
export async function callServer(
  address: string,
  path: string,
  request: ServerRequest,
): Promise<ServerAnswer> {
  try {
    const response = await fetch(`${address}${path}`, fetchOptions(request));
    const answer: unknown = await response.json();
    if (response.ok) return { isOk: true, value: answer };
    return { isOk: false, error: errorOf(answer) };
  } catch {
    // No server, a timeout, a stopped call and broken JSON all mean the same to a plugin: the server does not answer.
    return NO_ANSWER;
  }
}
