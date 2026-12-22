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

/** Stands in for the server: answers each call with the next of these JSON answers, and keeps the calls. */
export function serverAnswersInTurn(answers: unknown[]) {
  let next = 0;
  const fetchFake = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(() => {
    const answer = answers[Math.min(next, answers.length - 1)];
    next += 1;
    return Promise.resolve(Response.json(answer));
  });
  vi.stubGlobal('fetch', fetchFake);
  return fetchFake;
}

/** Stands in for a server that never answers: each call ends only when it is stopped. Keeps the calls. */
export function serverStaysSilent() {
  const fetchFake = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(
    (_url, { signal }) =>
      new Promise((_resolve, reject) => {
        signal?.addEventListener('abort', () => {
          reject(new Error('stopped'));
        });
      }),
  );
  vi.stubGlobal('fetch', fetchFake);
  return fetchFake;
}
