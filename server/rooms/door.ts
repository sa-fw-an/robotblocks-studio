import type { ServerResponse } from 'node:http';
import { fieldOf } from '../json.ts';
import type { Reply } from '../json.ts';
import { eventText, PING_EVERY_MS } from '../routes/events.ts';
import { isSameKey, makePublicId, makeSecret } from './codes.ts';
import { sendToRoom } from './member-streams.ts';
import { addPass } from './passes.ts';
import { DOOR_FULL, FORBIDDEN, TOO_MANY } from './replies.ts';
import { LONGEST_WAIT_MS, MOST_WAITING, QUIET_WAITER_MS } from './room-limits.ts';
import type { Room, Waiter } from './room-types.ts';

const PING_EVENT = eventText('ping', {});
const TURNED_AWAY_EVENT = eventText('turned-away', {});
const ENDED_EVENT = eventText('ended', {});

function listWaiting(room: Room): Waiter[] {
  return [...room.waiters.values()].filter((waiter) => waiter.lastEvent === undefined);
}

/** The `asking` event for these people, as the host may see them: never with their keys. */
export function askingEventFor(waiters: readonly Waiter[]): string {
  return eventText('asking', { waiting: waiters.map(({ id, name }) => ({ waiting: id, name })) });
}

function tellHost(room: Room): void {
  room.askingEvent = askingEventFor(listWaiting(room));
  sendToRoom(room);
}

/** Makes someone wait at the door until the host answers. */
export function addWaiter(
  room: Room,
  name: string,
  caller: { address: string; time: number },
): Reply {
  if (listWaiting(room).length >= MOST_WAITING) return DOOR_FULL;
  if (!room.mayAsk(caller.address)) return TOO_MANY;
  const waiter: Waiter = {
    id: makePublicId(),
    key: makeSecret(),
    name,
    askedAt: caller.time,
    quietSince: caller.time,
    stream: undefined,
    lastEvent: undefined,
  };
  room.waiters.set(waiter.id, waiter);
  tellHost(room);
  return { status: 202, body: { waiting: waiter.id, key: waiter.key } };
}

/** The person waiting whom a call comes from, or the reply that refuses it. */
export function findWaiter(room: Room, sender: unknown): Waiter | Reply {
  const id = fieldOf(sender, 'waiting');
  const key = fieldOf(sender, 'key');
  if (typeof id !== 'string' || typeof key !== 'string') return FORBIDDEN;
  const waiter = room.waiters.get(id);
  return waiter !== undefined && isSameKey(key, waiter.key) ? waiter : FORBIDDEN;
}

// An ended stream that is still open one ping later has a reader who is gone.
function ping(response: ServerResponse): void {
  if (response.writableEnded) response.destroy();
  else response.write(PING_EVENT);
}

/** Opens the stream of someone waiting. If they were answered while it was closed, they hear it now. */
export function openDoorStream(waiter: Waiter, response: ServerResponse, now: () => number): void {
  waiter.stream?.destroy();
  waiter.stream = response;
  const pinger = setInterval(ping, PING_EVERY_MS, response).unref();
  response.on('close', () => {
    clearInterval(pinger);
    // A newer stream may have taken over.
    if (waiter.stream !== response) return;
    waiter.stream = undefined;
    waiter.quietSince = now();
  });
  response.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
  response.flushHeaders();
  if (waiter.lastEvent !== undefined) response.end(waiter.lastEvent);
}

// The waiter is kept a little longer with the answer, in case their stream was cut just now.
function giveAnswer(waiter: Waiter, event: string, time: number): void {
  waiter.lastEvent = event;
  waiter.quietSince = time;
  waiter.stream?.end(event);
}

/** Answers one person waiting. Says false when they no longer wait. */
export function answerWaiter(room: Room, id: string, isLetIn: boolean, time: number): boolean {
  const waiter = listWaiting(room).find((waiting) => waiting.id === id);
  if (waiter === undefined) return false;
  const event = isLetIn
    ? eventText('let-in', { pass: addPass(room, false).text })
    : TURNED_AWAY_EVENT;
  giveAnswer(waiter, event, time);
  tellHost(room);
  return true;
}

/** Lets in everyone who waits. */
export function letEveryoneIn(room: Room, time: number): void {
  for (const { id } of listWaiting(room)) answerWaiter(room, id, true, time);
}

function isOver(waiter: Waiter, time: number): boolean {
  const isQuiet = waiter.stream === undefined || waiter.lastEvent !== undefined;
  if (isQuiet && time - waiter.quietSince >= QUIET_WAITER_MS) return true;
  return time - waiter.askedAt >= LONGEST_WAIT_MS;
}

function endWait(room: Room, waiter: Waiter): void {
  room.waiters.delete(waiter.id);
  if (waiter.lastEvent === undefined) waiter.stream?.end(ENDED_EVENT);
}

/** Someone waiting gives up, so the host no longer sees them. */
export function stopWaiting(room: Room, waiter: Waiter): void {
  endWait(room, waiter);
  tellHost(room);
}

/** Forgets those who hung up, waited too long, or have had their answer. */
export function sweepDoor(room: Room, time: number): void {
  const over = [...room.waiters.values()].filter((waiter) => isOver(waiter, time));
  for (const waiter of over) endWait(room, waiter);
  if (over.some((waiter) => waiter.lastEvent === undefined)) tellHost(room);
}

/** Tells everyone waiting that the room has ended. */
export function closeDoor(room: Room): void {
  for (const waiter of room.waiters.values()) endWait(room, waiter);
}
