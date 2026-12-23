import { isPlainObject } from '@rbs/plugin-api';
import type { PlainObject, PlainValue } from '@rbs/plugin-api';

/** One person in the room. */
export type Member = { member: string; name: string };

/** One numbered edit step, as the server sends it. The base checks the step itself. */
export type RoomStep = { seq: number; from: string; id: string; step: unknown };

/** This app's place in a room: the key is secret, and only the server ever gets it. */
export type Seat = { room: string; member: string; key: string };

/** What joining gives: this app's place, and the project after step `seq`. The event stream brings the steps after it. */
export type Joined = Omit<Seat, 'room'> & { seq: number; project: string };

// Every answer comes from outside the app, so each field is checked before it is used.
function fieldsOf(value: unknown): PlainObject | undefined {
  // JSON.parse gives only plain data.
  const data = value as PlainValue;
  return typeof data === 'object' && data !== null && isPlainObject(data) ? data : undefined;
}

function readMember(value: unknown): Member | undefined {
  const fields = fieldsOf(value);
  if (typeof fields?.member !== 'string' || typeof fields.name !== 'string') return undefined;
  return { member: fields.member, name: fields.name };
}

/** One numbered step from the room's event stream. */
export function readStep(value: unknown): RoomStep | undefined {
  const fields = fieldsOf(value);
  if (typeof fields?.seq !== 'number' || typeof fields.from !== 'string') return undefined;
  if (typeof fields.id !== 'string') return undefined;
  return { seq: fields.seq, from: fields.from, id: fields.id, step: fields.step };
}

/** The people in the room, the one there longest first. */
export function readMembers(value: unknown): Member[] {
  const members = fieldsOf(value)?.members;
  if (!Array.isArray(members)) return [];
  return members.map(readMember).filter((member) => member !== undefined);
}

/** The answer to making a room. */
export function readMadeRoom(value: unknown): Seat | undefined {
  const fields = fieldsOf(value);
  if (typeof fields?.room !== 'string') return undefined;
  if (typeof fields.member !== 'string' || typeof fields.key !== 'string') return undefined;
  return { room: fields.room, member: fields.member, key: fields.key };
}

/** The answer to joining a room. */
export function readJoined(value: unknown): Joined | undefined {
  const fields = fieldsOf(value);
  if (typeof fields?.member !== 'string' || typeof fields.key !== 'string') return undefined;
  if (typeof fields.seq !== 'number' || typeof fields.project !== 'string') return undefined;
  const { member, key, seq, project } = fields;
  return { member, key, seq, project };
}

/** The room's new count of steps, after sending some. */
export function readSeq(value: unknown): number | undefined {
  const seq = fieldsOf(value)?.seq;
  return typeof seq === 'number' ? seq : undefined;
}
