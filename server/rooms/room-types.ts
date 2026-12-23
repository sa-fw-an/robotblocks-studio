import type { ServerResponse } from 'node:http';
import type { IsAllowed } from '../rate-limit.ts';
import type { ServerLimits } from './room-limits.ts';
import type { StepHistory } from './step-history.ts';

/** One open event stream of a member, and how far it has got. */
export type MemberStream = {
  response: ServerResponse;
  // The number of the last step sent.
  sentSeq: number;
  // The last list of members sent, to send only a changed one.
  sentMembersEvent: string;
  // True while the reader has not yet taken what was written: nothing more is written until it has.
  isBlocked: boolean;
  wasBlockedAtLastPing: boolean;
};

/** One person in a room. `id` is public; `key` is their secret and is never sent to others. */
export type Member = {
  id: string;
  key: string;
  name: string;
  streams: Set<MemberStream>;
  // When they joined, last called, or last had a stream close.
  quietSince: number;
  // The number each of their newest steps got, by the step's id, to answer a retry.
  stepNumbers: Map<string, number>;
  mayCall: IsAllowed;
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
};
