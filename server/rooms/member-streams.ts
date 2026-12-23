import type { ServerResponse } from 'node:http';
import { eventText, PING_EVERY_MS } from '../routes/events.ts';
import { MOST_STREAMS_A_MEMBER } from './room-limits.ts';
import type { Member, MemberStream, Room } from './room-types.ts';

const PING_EVENT = eventText('ping', {});
const RESTART_EVENT = eventText('restart', {});
const ENDED_EVENT = eventText('ended', {});

// Not blocked, and not ended or cut off while its 'close' event is still on the way.
function canWrite({ isBlocked, response }: MemberStream): boolean {
  return !isBlocked && !response.writableEnded && !response.destroyed;
}

function write(stream: MemberStream, event: string | Buffer): void {
  // `write` says false when the reader is slow; 'drain' tells when it has caught up.
  stream.isBlocked = !stream.response.write(event);
}

// Ends a stream with a last event. A blocked reader would never take it, so that one is cut off.
function closeStream(stream: MemberStream, lastEvent: string): void {
  if (stream.isBlocked) stream.response.destroy();
  else stream.response.end(lastEvent);
}

// Sends what this stream has not had yet. Its place is `sentSeq`, so no step is lost, repeated or out of order.
function sendWaiting(room: Room, stream: MemberStream): void {
  while (canWrite(stream)) {
    if (stream.sentSeq < room.history.droppedSeq) {
      closeStream(stream, RESTART_EVENT);
      return;
    }
    if (stream.sentMembersEvent !== room.membersEvent) {
      stream.sentMembersEvent = room.membersEvent;
      write(stream, room.membersEvent);
      continue;
    }
    const step = room.history.eventAfter(stream.sentSeq);
    if (step === undefined) return;
    stream.sentSeq += 1;
    write(stream, step);
  }
}

/** Sends every open stream of a room what it has not had yet. */
export function sendToRoom(room: Room): void {
  for (const member of room.members.values()) {
    for (const stream of member.streams) sendWaiting(room, stream);
  }
}

// Who is in a room, oldest member first, as others may see them: never with their keys.
function listMembers(room: Room) {
  return [...room.members.values()].map(({ id, name }) => ({ member: id, name }));
}

/** Tells everyone in a room who is here. */
export function tellMembers(room: Room): void {
  room.membersEvent = eventText('members', { members: listMembers(room) });
  sendToRoom(room);
}

// A reader that took nothing between two pings is too slow: it is cut off, and connects again with its own `after`.
function ping(stream: MemberStream): void {
  if (canWrite(stream)) write(stream, PING_EVENT);
  else if (stream.wasBlockedAtLastPing) stream.response.destroy();
  else stream.wasBlockedAtLastPing = true;
}

/** Opens an event stream for a member: every step after `after`, then each new one as it comes. */
export function openStream(
  room: Room,
  member: Member,
  response: ServerResponse,
  options: { after: number; now: () => number },
): void {
  const stream: MemberStream = {
    response,
    sentSeq: options.after,
    sentMembersEvent: '',
    isBlocked: false,
    wasBlockedAtLastPing: false,
  };
  const [oldest] = member.streams;
  if (oldest !== undefined && member.streams.size >= MOST_STREAMS_A_MEMBER) {
    oldest.response.destroy();
  }
  member.streams.add(stream);
  const pinger = setInterval(ping, PING_EVERY_MS, stream).unref();
  response.on('drain', () => {
    stream.isBlocked = false;
    stream.wasBlockedAtLastPing = false;
    sendWaiting(room, stream);
  });
  response.on('close', () => {
    clearInterval(pinger);
    member.streams.delete(stream);
    member.quietSince = options.now();
  });
  response.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
  sendWaiting(room, stream);
}

/** Tells a member's streams that it is over for them, and closes them. */
export function endStreams(member: Member): void {
  for (const stream of member.streams) closeStream(stream, ENDED_EVENT);
}
