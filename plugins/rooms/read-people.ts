import type { WorkspacePlace } from '@rbs/plugin-api';
import { fieldsOf } from './read-answers';

// The themes have this many colours for people.
const COLOR_COUNT = 8;

/** One person in the room. Their colour, a number from 0, is the same in everyone's app. */
export type Member = { member: string; name: string; color: number };

/** Who may come in: anyone with the link, people with the password, or people the host lets in. */
export type Access = 'open' | 'password' | 'ask';

/** Who is in the room, the one there longest first, which of them is the host, and who may come in. */
export type RoomPeople = { members: Member[]; host: string; access: Access };

/** Someone who waits for the host to let them in. */
export type Asker = { waiting: string; name: string };

/** Where each member who moved is now, by member id. */
export type Places = Readonly<Record<string, WorkspacePlace | null>>;

function readColor(value: unknown): number {
  const isColor = Number.isInteger(value) && Number(value) >= 0 && Number(value) < COLOR_COUNT;
  return isColor ? Number(value) : 0;
}

function readMember(value: unknown): Member | undefined {
  const fields = fieldsOf(value);
  if (typeof fields?.member !== 'string' || typeof fields.name !== 'string') return undefined;
  return { member: fields.member, name: fields.name, color: readColor(fields.color) };
}

function readAccess(value: unknown): Access {
  return value === 'password' || value === 'ask' ? value : 'open';
}

/** The `members` event. */
export function readPeople(value: unknown): RoomPeople {
  const fields = fieldsOf(value);
  const members = Array.isArray(fields?.members) ? fields.members : [];
  return {
    members: members.map(readMember).filter((member) => member !== undefined),
    host: typeof fields?.host === 'string' ? fields.host : '',
    access: readAccess(fields?.access),
  };
}

function readAsker(value: unknown): Asker | undefined {
  const fields = fieldsOf(value);
  if (typeof fields?.waiting !== 'string' || typeof fields.name !== 'string') return undefined;
  return { waiting: fields.waiting, name: fields.name };
}

/** The `asking` event: everyone who waits now. */
export function readAsking(value: unknown): Asker[] {
  const waiting = fieldsOf(value)?.waiting;
  if (!Array.isArray(waiting)) return [];
  return waiting.map(readAsker).filter((asker) => asker !== undefined);
}

function readPlace(value: unknown): WorkspacePlace | null {
  const fields = fieldsOf(value);
  if (typeof fields?.x !== 'number' || typeof fields.y !== 'number') return null;
  const blocks = Array.isArray(fields.blocks) ? fields.blocks : [];
  return { x: fields.x, y: fields.y, blocks: blocks.filter((id) => typeof id === 'string') };
}

/** The `places` event. */
export function readPlaces(value: unknown): Places {
  const places = fieldsOf(fieldsOf(value)?.places) ?? {};
  return Object.fromEntries(
    Object.entries(places).map(([member, place]) => [member, readPlace(place)]),
  );
}
