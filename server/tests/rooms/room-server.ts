import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, vi } from 'vitest';
import { readConfig } from '../../config.ts';
import { rooms } from '../../routes/rooms.ts';
import { makeServer } from '../../start-server.ts';

/** A member as the server gives them back to their own app. */
export type Me = { room: string; member: string; key: string };
type Answer = { status: number; body: Record<string, unknown> };
export type StreamEvent = { name: string; data: Record<string, unknown> };

const running: Server[] = [];
const hangUps: AbortController[] = [];

afterEach(() => {
  for (const hangUp of hangUps.splice(0)) hangUp.abort();
  for (const server of running.splice(0)) {
    server.closeAllConnections();
    server.close();
  }
  vi.useRealTimers();
});

/** Makes the server's clock and sweeps move only with `vi.advanceTimersByTime`. Call it before `startRooms`. */
export function stopClock(): void {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
}

/** Starts the server with rooms on, on a free port, and gives back the address of the rooms. */
export async function startRooms(environment: Record<string, string> = {}): Promise<string> {
  const server = makeServer(readConfig({ ROOMS: 'on', ...environment }), [rooms]);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  running.push(server);
  // A server listening on a port gives its address as an AddressInfo, never as a pipe name.
  const { port } = server.address() as AddressInfo;
  return `http://127.0.0.1:${port}/api/rooms`;
}

async function readAnswer(response: Response): Promise<Answer> {
  const text = await response.text();
  // Every route answers a JSON object, or nothing with 204.
  const body = (text === '' ? {} : JSON.parse(text)) as Record<string, unknown>;
  return { status: response.status, body };
}

export async function post(url: string, body: unknown, caller = '10.0.0.1'): Promise<Answer> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': caller },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  return readAnswer(response);
}

export async function get(url: string): Promise<Answer> {
  return readAnswer(await fetch(url));
}

/** Makes a room only some can join, and gives back its host with their pass. */
export async function makeClosedRoom(
  address: string,
  entry: { access: string; password?: string },
) {
  const { body } = await post(address, { name: 'Ada', project: '{}', ...entry });
  const me: Me = { room: String(body.room), member: String(body.member), key: String(body.key) };
  return { ...me, pass: String(body.pass) };
}

/** Makes a room and gives back its first member. */
export async function makeRoom(address: string, project = '{}', caller?: string): Promise<Me> {
  const { body } = await post(address, { name: 'Ada', project }, caller);
  return { room: String(body.room), member: String(body.member), key: String(body.key) };
}

export async function join(address: string, room: string, name = 'Ben') {
  const { body } = await post(`${address}/${room}/join`, { name });
  return { me: { room, member: String(body.member), key: String(body.key) }, body };
}

/** Calls one of a member's routes, like `steps`, with their id and key. */
export function callAs(address: string, me: Me, route: string, body: object = {}) {
  return post(`${address}/${me.room}/${route}`, { member: me.member, key: me.key, ...body });
}

export function sendSteps(address: string, me: Me, after: number, ids: string[]) {
  return callAs(address, me, 'steps', {
    after,
    steps: ids.map((id) => ({ id, step: { do: id } })),
  });
}

function parseEvent(text: string): StreamEvent {
  const [first = '', second = ''] = text.split('\n');
  // The server's events always hold a JSON object.
  const data = JSON.parse(second.slice('data: '.length)) as Record<string, unknown>;
  return { name: first.slice('event: '.length), data };
}

export function eventsUrl(address: string, me: Me, after: number): string {
  return `${address}/${me.room}/events?member=${me.member}&key=${me.key}&after=${after}`;
}

/** Asks to come into a room where the host answers, and gives back who waits. */
export async function askToJoin(address: string, room: string, name = 'Ben', caller?: string) {
  const { status, body } = await post(`${address}/${room}/join`, { name }, caller);
  return { status, body, waiting: String(body.waiting), key: String(body.key) };
}

export function doorUrl(address: string, room: string, waiter: { waiting: string; key: string }) {
  return `${address}/${room}/door?waiting=${waiter.waiting}&key=${waiter.key}`;
}

/** Opens a member's event stream. */
export function openStream(address: string, me: Me, after = 0) {
  return openEvents(eventsUrl(address, me, after));
}

/** Opens an event stream. `next` gives the next event, or undefined once the stream has ended. */
export async function openEvents(url: string) {
  const hangUp = new AbortController();
  hangUps.push(hangUp);
  const response = await fetch(url, { signal: hangUp.signal });
  const reader: ReadableStreamDefaultReader<Uint8Array> | undefined = response.body?.getReader();
  if (reader === undefined) throw new Error('The answer has no body');
  const decoder = new TextDecoder();
  let text = '';
  const next = async (): Promise<StreamEvent | undefined> => {
    while (!text.includes('\n\n')) {
      const chunk = await reader.read();
      if (chunk.done) return undefined;
      text += decoder.decode(chunk.value, { stream: true });
    }
    const end = text.indexOf('\n\n');
    const event = parseEvent(text.slice(0, end));
    text = text.slice(end + 2);
    return event;
  };
  const close = () => {
    hangUp.abort();
  };
  return { response, next, close };
}

/** Reads events until one has this name, and gives back that one. */
export async function nextNamed(
  stream: { next: () => Promise<StreamEvent | undefined> },
  name: string,
): Promise<StreamEvent> {
  for (;;) {
    const event = await stream.next();
    if (event === undefined) throw new Error(`The stream ended before ${name}`);
    if (event.name === name) return event;
  }
}
