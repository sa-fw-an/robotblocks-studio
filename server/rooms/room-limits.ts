import { readCount } from '../config.ts';
import type { Environment } from '../config.ts';
import type { RateRule } from '../rate-limit.ts';
import type { ShareLimits } from '../shares.ts';

const KILOBYTE = 1024;
const MEGABYTE = 1024 * KILOBYTE;
const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;

export const MOST_MEMBERS = 10;
export const MOST_NAME_CHARS = 40;
// Long enough for any step id.
export const MOST_ID_CHARS = 100;

export const FEWEST_PASSWORD_CHARS = 6;
export const MOST_PASSWORD_CHARS = 64;
// For the whole server. A hash takes a few hundredths of a second, so the last of these waits about a second.
export const MOST_WAITING_HASHES = 100;
// Far more than ever come back to one room. When a new one is needed, the oldest nobody here holds goes.
export const MOST_PASSES = 100;

// People waiting at the door of one room.
export const MOST_WAITING = 10;
export const QUIET_WAITER_MS = 30 * SECOND_MS;
export const LONGEST_WAIT_MS = 10 * MINUTE_MS;

export const MOST_PLACE_BLOCKS = 20;
export const MOST_BLOCK_ID_CHARS = 64;
export const PLACES_EVERY_MS = 100;

export const MOST_STEPS_A_CALL = 50;
export const MOST_STEP_BYTES = MEGABYTE;
// Far deeper than any real step, and shallow enough that no reader runs out of stack.
export const MOST_STEP_DEPTH = 1000;
export const MOST_PROJECT_BYTES = 5 * MEGABYTE;
export const MOST_ASSET_BYTES = 5 * MEGABYTE;
export const MOST_ROOM_ASSET_BYTES = 30 * MEGABYTE;
// Stops millions of tiny files, which would cost far more memory than their bytes.
export const MOST_ROOM_ASSETS = 500;

// Steps newer than the newest snapshot can't be dropped, so a room at one of these needs a snapshot first.
export const MOST_KEPT_STEPS = 10_000;
export const MOST_KEPT_STEP_BYTES = 20 * MEGABYTE;
// More than a sender ever has waiting for an answer, so a retry is always known.
export const MOST_REMEMBERED_STEP_IDS = 500;

// The biggest body of each kind of call, refused before it is read in full.
export const SMALL_BODY_BYTES = 10 * KILOBYTE;
export const STEPS_BODY_BYTES = 10 * MEGABYTE;
// Writing a project inside JSON puts a backslash before each quote, which can double it.
export const PROJECT_BODY_BYTES = 2 * MOST_PROJECT_BYTES + SMALL_BODY_BYTES;
// Base64 writes 3 bytes as 4 letters.
export const ASSET_BODY_BYTES = Math.ceil((MOST_ASSET_BYTES * 4) / 3) + SMALL_BODY_BYTES;

// Two, so a new stream can open before the server hears that the old one is gone.
export const MOST_STREAMS_A_MEMBER = 2;
// Answers made but not yet taken by their callers. A class that joins together from one address shares a half.
export const MOST_UNSENT: ShareLimits = { perCaller: 100 * MEGABYTE, total: 200 * MEGABYTE };

export const SWEEP_EVERY_MS = 5 * SECOND_MS;
export const QUIET_MEMBER_MS = MINUTE_MS;
export const EMPTY_ROOM_MS = 10 * MINUTE_MS;

// A school often shares one address, so these fit a few classes at once.
export const MAKE_ROOM_RULE: RateRule = { most: 100, windowMs: 10 * MINUTE_MS };
export const MOST_ROOMS_A_CALLER = 100;
export const JOIN_RULE: RateRule = { most: 120, windowMs: MINUTE_MS };
// For each room and address, so one person can't use up the guesses of the whole room.
export const WRONG_PASSWORD_RULE: RateRule = { most: 30, windowMs: MINUTE_MS };
// For each room, over all addresses: a guesser with many networks gets no more. Nobody with a pass has to guess.
export const ROOM_WRONG_PASSWORD_RULE: RateRule = { most: 100, windowMs: MINUTE_MS };
// For each room and address, so someone turned away can't keep calling the host.
export const ASK_RULE: RateRule = { most: 10, windowMs: MINUTE_MS };
// Counted for each member who acts as host. Each change to a password costs a slow hash.
export const ACCESS_RULE: RateRule = { most: 30, windowMs: MINUTE_MS };
// Counted for each member, not each address: about 30 calls a second, faster than anyone edits.
export const MEMBER_CALL_RULE: RateRule = { most: 300, windowMs: 10 * SECOND_MS };
// Wrong keys and broken bodies, all from one address: room for a class that reconnects together.
export const REFUSED_CALL_RULE: RateRule = { most: 100, windowMs: MINUTE_MS };

const DEFAULT_ROOMS = 500;
const DEFAULT_PROJECTS_MB = 500;
const DEFAULT_ASSETS_MB = 300;

/** The limits that size the whole server: how many rooms, and the memory for their projects with steps, and for their files. */
export type ServerLimits = { rooms: number; projectBytes: number; assetBytes: number };

/** The limits from ROOMS_MOST_ROOMS, ROOMS_PROJECTS_MB and ROOMS_ASSETS_MB, with a default for each left out. */
export function readServerLimits(environment: Environment): ServerLimits {
  const projectsMb = environment.ROOMS_PROJECTS_MB;
  const assetsMb = environment.ROOMS_ASSETS_MB;
  return {
    rooms: readCount(environment.ROOMS_MOST_ROOMS, 'ROOMS_MOST_ROOMS', DEFAULT_ROOMS),
    projectBytes: readCount(projectsMb, 'ROOMS_PROJECTS_MB', DEFAULT_PROJECTS_MB) * MEGABYTE,
    assetBytes: readCount(assetsMb, 'ROOMS_ASSETS_MB', DEFAULT_ASSETS_MB) * MEGABYTE,
  };
}
