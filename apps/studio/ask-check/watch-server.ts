// The server's words for an ask the model never got to work on, as `server/ai/README.md` lists them.
const NOT_ASKED = [
  ...['too-many', 'too-many-today', 'all-used-today', 'provider-busy', 'refused'],
  ...['provider-down', 'no-credit', 'bad-key', 'model-not-found'],
];
// Asking more is no use after one of these.
const STOPS_ALL = ['all-used-today', 'too-many-today', 'no-credit', 'bad-key', 'model-not-found'];

/** The calls one ask made to the AI's routes, how long they took, and the problem that kept the model from working on the last one. */
export type ServerCalls = { count: number; seconds: number; notAsked?: string; stopsAll: boolean };

async function readError(response: Response): Promise<string> {
  const body: unknown = await response.clone().json();
  return typeof body === 'object' && body !== null && 'error' in body ? String(body.error) : '';
}

/** Does the work while it counts the calls to the AI's routes. The app hides why a call failed; this keeps it. */
export async function watchServer<Result>(
  work: () => Promise<Result>,
): Promise<{ result: Result; calls: ServerCalls }> {
  const calls: ServerCalls = { count: 0, seconds: 0, stopsAll: false };
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const isAsk = String(input instanceof Request ? input.url : input).includes('/ai/');
    if (!isAsk) return realFetch(input, init);
    calls.count += 1;
    calls.notAsked = 'no answer from the server';
    const start = performance.now();
    const response = await realFetch(input, init);
    calls.seconds += (performance.now() - start) / 1000;
    const error = response.ok ? '' : await readError(response);
    calls.notAsked = NOT_ASKED.includes(error) ? error : undefined;
    calls.stopsAll ||= STOPS_ALL.includes(error);
    return response;
  };
  try {
    return { result: await work(), calls };
  } finally {
    globalThis.fetch = realFetch;
  }
}
