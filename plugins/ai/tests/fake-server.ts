import { vi } from 'vitest';

/** Stands in for the server: answers every call with this JSON and status, and keeps the calls. */
export function serverAnswers(answer: unknown, status = 200) {
  const fetchFake = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(() =>
    Promise.resolve(Response.json(answer, { status })),
  );
  vi.stubGlobal('fetch', fetchFake);
  return fetchFake;
}

/** The JSON body of the call the app made, by its place in the calls. */
export function sentBody(fetchFake: ReturnType<typeof serverAnswers>, index = 0): unknown {
  const body = fetchFake.mock.calls[index]?.[1].body;
  return JSON.parse(typeof body === 'string' ? body : 'null');
}
