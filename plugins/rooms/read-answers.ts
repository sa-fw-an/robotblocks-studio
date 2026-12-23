import { isPlainObject } from '@rbs/plugin-api';
import type { PlainObject, PlainValue } from '@rbs/plugin-api';

/** One numbered edit step, as the server sends it. The base checks the step itself. */
export type RoomStep = { seq: number; from: string; id: string; step: unknown };

/** This app's place in a room. The key and the pass are secret, and only the server ever gets them. The pass outlives the place: with it a reload comes back without the password or the asking. */
export type Seat = { room: string; member: string; key: string; pass: string };

/** What joining gives: this app's place, and the project after step `seq`. The event stream brings the steps after it. */
export type Joined = Omit<Seat, 'room'> & { seq: number; project: string };

/** This app's place at the door of a room, while its host has not answered. */
export type DoorPlace = { waiting: string; key: string };

/** An answer's fields. Every answer comes from outside the app, so each field is checked before it is used. */
export function fieldsOf(value: unknown): PlainObject | undefined {
  // JSON.parse gives only plain data.
  const data = value as PlainValue;
  return isPlainObject(data) ? data : undefined;
}

/** The data of an event from a stream. */
export function readEventData(event: MessageEvent): unknown {
  try {
    return JSON.parse(String(event.data));
  } catch {
    // Broken JSON reads as an event with nothing in it.
    return undefined;
  }
}

// The part of a place in a room that making and joining both give.
function readSeatParts(fields: PlainObject | undefined): Omit<Seat, 'room'> | undefined {
  if (typeof fields?.member !== 'string' || typeof fields.key !== 'string') return undefined;
  if (typeof fields.pass !== 'string') return undefined;
  return { member: fields.member, key: fields.key, pass: fields.pass };
}

/** One numbered step from the room's event stream. */
export function readStep(value: unknown): RoomStep | undefined {
  const fields = fieldsOf(value);
  if (typeof fields?.seq !== 'number' || typeof fields.from !== 'string') return undefined;
  if (typeof fields.id !== 'string') return undefined;
  return { seq: fields.seq, from: fields.from, id: fields.id, step: fields.step };
}

/** The answer to making a room. */
export function readMadeRoom(value: unknown): Seat | undefined {
  const fields = fieldsOf(value);
  const seat = readSeatParts(fields);
  if (seat === undefined || typeof fields?.room !== 'string') return undefined;
  return { ...seat, room: fields.room };
}

/** The answer to joining a room. */
export function readJoined(value: unknown): Joined | undefined {
  const fields = fieldsOf(value);
  const seat = readSeatParts(fields);
  if (seat === undefined || typeof fields?.seq !== 'number') return undefined;
  if (typeof fields.project !== 'string') return undefined;
  return { ...seat, seq: fields.seq, project: fields.project };
}

/** The answer to joining a room whose host lets people in: a place at its door. */
export function readDoorPlace(value: unknown): DoorPlace | undefined {
  const fields = fieldsOf(value);
  if (typeof fields?.waiting !== 'string' || typeof fields.key !== 'string') return undefined;
  return { waiting: fields.waiting, key: fields.key };
}

/** The pass someone gets when they are let in. */
export function readPass(value: unknown): string | undefined {
  const pass = fieldsOf(value)?.pass;
  return typeof pass === 'string' ? pass : undefined;
}

/** The room's new count of steps, after sending some. */
export function readSeq(value: unknown): number | undefined {
  const seq = fieldsOf(value)?.seq;
  return typeof seq === 'number' ? seq : undefined;
}
