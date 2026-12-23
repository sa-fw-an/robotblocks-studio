import type { ServerResponse } from 'node:http';
import { eventText, PING_EVERY_MS } from '../routes/events.ts';
import { sendPlaces } from './places.ts';
import { MOST_STREAMS_A_MEMBER } from './room-limits.ts';
import type { Member, MemberStream, Room } from './room-types.ts';
import { canWrite, closeStream, write } from './stream-writes.ts';

const PING_EVENT = eventText('ping', {});
const RESTART_EVENT = eventText('restart', {});
/** The last event of a member who left. */
export const ENDED_EVENT = eventText('ended', {});
/** The last event of a member the host put out. */
export const REMOVED_EVENT = eventText('removed', {});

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
    const askingEvent = room.hostId === stream.member.id ? room.askingEvent : '';
    if (stream.sentAskingEvent !== askingEvent) {
      stream.sentAskingEvent = askingEvent;
      if (askingEvent !== '') write(stream, askingEvent);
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
  return [...room.members.values()].map(({ id, name, color }) => ({ member: id, name, color }));
}

// The newest tab with the host's pass, since an older one may be a page that was closed. Without one, the member here longest.
function findHost(room: Room): Member | undefined {
  const members = [...room.members.values()];
  return members.findLast((member) => member.pass.isHost) ?? members[0];
}

/** Tells everyone in a room who is here, who is host, and who may come in. */
export function tellMembers(room: Room): void {
  room.hostId = findHost(room)?.id ?? '';
  room.membersEvent = eventText('members', {
    members: listMembers(room),
    host: room.hostId,
    access: room.entry.access,
  });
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
    member,
    response,
    sentSeq: options.after,
    sentMembersEvent: '',
    sentAskingEvent: '',
    // Those with no place too: the member may have been cut off before hearing that someone's place went away.
    movedMembers: new Set([...room.members.keys()].filter((id) => id !== member.id)),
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
    sendPlaces(room, stream);
  });
  response.on('close', () => {
    clearInterval(pinger);
    member.streams.delete(stream);
    member.quietSince = options.now();
  });
  response.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
  sendWaiting(room, stream);
  sendPlaces(room, stream);
}

/** Tells a member's streams that it is over for them, and closes them. */
export function endStreams(member: Member, lastEvent: string): void {
  for (const stream of member.streams) closeStream(stream, lastEvent);
}
