import type { ServerResponse } from 'node:http';
import type { IsAllowed } from '../rate-limit.ts';
import type { Refusals } from './refusals.ts';
import type { ServerLimits } from './room-limits.ts';
import type { StepHistory } from './step-history.ts';

/** One open event stream of a member, and how far it has got. */
export type MemberStream = {
  member: Member;
  response: ServerResponse;
  // The number of the last step sent.
  sentSeq: number;
  // The last list of members sent, to send only a changed one.
  sentMembersEvent: string;
  // The last list of people waiting sent, or '' while this member is not the host.
  sentAskingEvent: string;
  // The ids of members whose newest place this stream has not had.
  movedMembers: Set<string>;
  // True while the reader has not yet taken what was written: nothing more is written until it has.
  isBlocked: boolean;
  wasBlockedAtLastPing: boolean;
};

/** Where a member is: their pointer in the workspace, and the ids of the blocks they selected. */
export type Place = { x: number; y: number; blocks: string[] };

/** What lets its owner back into a room without asking. The owner has the text; the server keeps only its hash. */
export type Pass = {
  hash: Buffer;
  isHost: boolean;
  // The color its owner had here last. Undefined until they first came in.
  lastColor: number | undefined;
};

export type PasswordHash = { salt: Buffer; hash: Buffer };

/** Who may come in without a pass. A new object for each change, so a check begun before one is known to be old. */
export type Entry = { access: 'open' | 'ask' } | { access: 'password'; passwordHash: PasswordHash };

/** One person at the door of a room, waiting for the host. `key` is their secret. */
export type Waiter = {
  id: string;
  key: string;
  name: string;
  askedAt: number;
  // When they asked, were answered, or last had their stream close.
  quietSince: number;
  stream: ServerResponse | undefined;
  // The host's answer as an event, once there is one.
  lastEvent: string | undefined;
};

/** One person in a room. `id` is public; `key` is their secret and is never sent to others. */
export type Member = {
  id: string;
  key: string;
  name: string;
  // Shared by all the tabs one person has open.
  pass: Pass;
  // From 0 to 7: which of the app's colors for people shows them, the same in everyone's app.
  color: number;
  place: Place | null;
  streams: Set<MemberStream>;
  // When they joined, last called, or last had a stream close.
  quietSince: number;
  // The number each of their newest steps got, by the step's id, to answer a retry.
  stepNumbers: Map<string, number>;
  mayCall: IsAllowed;
  mayChangeAccess: IsAllowed;
};

/** The bytes used by rooms: for their snapshots with kept steps, and for their files. */
type UsedMemory = { projectBytes: number; assetBytes: number };

/** A caller group with rooms it made, and the memory those rooms use together. */
export type Maker = UsedMemory & { caller: string; roomCount: number };

/** One project that several people edit. It lives in memory only. */
export type Room = {
  code: string;
  maker: Maker;
  members: Map<string, Member>;
  membersEvent: string;
  // Who acts as host now, or '' with nobody here.
  hostId: string;
  entry: Entry;
  // How many calls came to change who may come in, and the number of the one that made `entry`.
  accessCalls: number;
  entryCall: number;
  // Oldest first.
  passes: Pass[];
  // The hashes of passes ended when someone was removed, oldest first, to tell their owners so.
  endedPasses: Buffer[];
  // Counted for each caller, and for all of them together.
  wrongPasswords: Refusals;
  allWrongPasswords: Refusals;
  waiters: Map<string, Waiter>;
  askingEvent: string;
  mayAsk: IsAllowed;
  // True for a moment after places were sent; `hasGatheredPlaces` tells that someone moved during it.
  isGatheringPlaces: boolean;
  hasGatheredPlaces: boolean;
  history: StepHistory;
  // The newest snapshot of the project, as the text of its project.json, and the number of its last step.
  project: Buffer;
  projectSeq: number;
  assets: Map<string, Buffer>;
  assetBytes: number;
  // When the last member left. It says nothing while someone is here.
  emptySince: number;
};

/** Every room, with the memory they use together. */
export type Rooms = {
  byCode: Map<string, Room>;
  // By caller group. One with no rooms left is forgotten.
  makers: Map<string, Maker>;
  limits: ServerLimits;
  now: () => number;
  used: UsedMemory;
  // Passwords being hashed now or waiting for it.
  waitingHashes: number;
};
