// Adapted from ProseMirror's collaborative editing server, MIT, see NOTICE.md.
import { fieldOf } from '../json.ts';
import type { JsonValue, Reply } from '../json.ts';
import { countBytes, hasSpace } from './memory.ts';
import { sendToRoom } from './member-streams.ts';
import { BAD_REQUEST, BEHIND, DONE, OLD_SNAPSHOT, SERVER_FULL } from './replies.ts';
import { TOO_BIG, TOO_MANY } from './replies.ts';
import {
  MOST_ID_CHARS,
  MOST_KEPT_STEP_BYTES,
  MOST_KEPT_STEPS,
  MOST_PROJECT_BYTES,
  MOST_REMEMBERED_STEP_IDS,
  MOST_STEP_BYTES,
  MOST_STEP_DEPTH,
  MOST_STEPS_A_CALL,
} from './room-limits.ts';
import type { Member, Room, Rooms } from './room-types.ts';
import type { SentStep } from './step-history.ts';

function isDeeperThan(value: unknown, depth: number): boolean {
  if (typeof value !== 'object' || value === null) return false;
  if (depth === 0) return true;
  return Object.values(value).some((child) => isDeeperThan(child, depth - 1));
}

function readStep(value: unknown): SentStep | undefined {
  const id = fieldOf(value, 'id');
  const step = fieldOf(value, 'step');
  if (typeof id !== 'string' || id === '' || id.length > MOST_ID_CHARS) return undefined;
  if (typeof step !== 'object' || step === null) return undefined;
  if (isDeeperThan(step, MOST_STEP_DEPTH)) return undefined;
  // It came out of the JSON body, so it is a value JSON can hold.
  return { id, step: step as JsonValue };
}

// The steps of a call, or undefined when one has the wrong shape or two share an id.
function readSteps(values: readonly unknown[]): SentStep[] | undefined {
  const steps = values.map(readStep).filter((step) => step !== undefined);
  const ids = new Set(steps.map((step) => step.id));
  return ids.size === values.length ? steps : undefined;
}

function sizeOf(step: SentStep): number {
  return Buffer.byteLength(JSON.stringify(step.step));
}

/** A step's number as a caller sends it, from 0, or undefined when it is not one this room has reached. */
export function readSeq(room: Room, value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isInteger(value)) return undefined;
  return value >= 0 && value <= room.history.seq ? value : undefined;
}

// Runs a change to a room's project or steps, and keeps the counts of memory right.
function changeProject(rooms: Rooms, room: Room, change: () => void): void {
  const bytesBefore = room.project.length + room.history.bytes;
  change();
  const addedBytes = room.project.length + room.history.bytes - bytesBefore;
  countBytes(rooms, room, 'projectBytes', addedBytes);
}

function isRoomFullOfSteps(room: Room, count: number, bytes: number): boolean {
  const { keptCount, bytes: keptBytes } = room.history;
  return keptCount + count > MOST_KEPT_STEPS || keptBytes + bytes > MOST_KEPT_STEP_BYTES;
}

// Says why there is no space for more steps, after dropping the ones the snapshot already holds.
function findNoSpace(rooms: Rooms, room: Room, count: number, bytes: number): Reply | undefined {
  const isServerFull = () => !hasSpace(rooms, room.maker, 'projectBytes', bytes);
  if (!isRoomFullOfSteps(room, count, bytes) && !isServerFull()) return undefined;
  changeProject(rooms, room, () => {
    room.history.dropUpTo(room.projectSeq);
  });
  if (isRoomFullOfSteps(room, count, bytes)) return TOO_MANY;
  return isServerFull() ? SERVER_FULL : undefined;
}

function rememberNumbers(member: Member, steps: readonly SentStep[], firstSeq: number): void {
  for (const [index, { id }] of steps.entries()) member.stepNumbers.set(id, firstSeq + index);
  // A Map lists its keys oldest first.
  for (const id of member.stepNumbers.keys()) {
    if (member.stepNumbers.size <= MOST_REMEMBERED_STEP_IDS) return;
    member.stepNumbers.delete(id);
  }
}

// A sender that lost the answer sends the same steps again: they keep the numbers they have.
function findRetry(member: Member, steps: readonly SentStep[]): Reply | undefined {
  if (steps.length === 0) return undefined;
  const numbers = steps.map((step) => member.stepNumbers.get(step.id));
  const known = numbers.filter((seq) => seq !== undefined);
  return known.length === steps.length
    ? { status: 200, body: { seq: Math.max(...known) } }
    : undefined;
}

// Whether steps made on step number `after` may be numbered now, or the reply that ends the call.
function checkPlace(room: Room, member: Member, steps: readonly SentStep[], after: unknown) {
  const { seq } = room.history;
  const place = readSeq(room, after);
  if (place === undefined) return BAD_REQUEST;
  // With no steps, the app only asks whether its place in the room is still good.
  if (steps.length === 0) return { status: 200, body: { seq } };
  if (place < seq) return BEHIND;
  // Numbered before and now mixed with new ones: a second number would repeat them for everyone.
  return steps.some((step) => member.stepNumbers.has(step.id)) ? BAD_REQUEST : undefined;
}

/** Numbers a member's steps and sends them to everyone, all or none. Refused when the room has moved on since `after`. */
export function addSteps(rooms: Rooms, room: Room, member: Member, body: unknown): Reply {
  const values = fieldOf(body, 'steps');
  if (!Array.isArray(values)) return BAD_REQUEST;
  if (values.length > MOST_STEPS_A_CALL) return TOO_BIG;
  const steps = readSteps(values);
  if (steps === undefined) return BAD_REQUEST;
  const early = findRetry(member, steps) ?? checkPlace(room, member, steps, fieldOf(body, 'after'));
  if (early !== undefined) return early;

  const sizes = steps.map(sizeOf);
  if (sizes.some((size) => size > MOST_STEP_BYTES)) return TOO_BIG;
  const bytes = sizes.reduce((total, size) => total + size, 0);
  const noSpace = findNoSpace(rooms, room, steps.length, bytes);
  if (noSpace !== undefined) return noSpace;

  const firstSeq = room.history.seq + 1;
  changeProject(rooms, room, () => {
    room.history.add(member.id, steps);
  });
  rememberNumbers(member, steps, firstSeq);
  sendToRoom(room);
  return { status: 200, body: { seq: room.history.seq } };
}

/** Keeps a newer snapshot of the project, so new members need fewer steps and old steps can go. */
export function saveSnapshot(rooms: Rooms, room: Room, body: unknown): Reply {
  const seq = readSeq(room, fieldOf(body, 'seq'));
  const text = fieldOf(body, 'project');
  if (seq === undefined || typeof text !== 'string' || text === '') return BAD_REQUEST;
  if (seq <= room.projectSeq) return OLD_SNAPSHOT;
  const project = Buffer.from(text);
  if (project.length > MOST_PROJECT_BYTES) return TOO_BIG;
  const addedBytes = project.length - room.project.length;
  if (!hasSpace(rooms, room.maker, 'projectBytes', addedBytes)) return SERVER_FULL;
  changeProject(rooms, room, () => {
    // Steps since the snapshot before this one stay, so a stream that reconnects now can still go on.
    room.history.dropUpTo(room.projectSeq);
    room.project = project;
    room.projectSeq = seq;
  });
  return DONE;
}
