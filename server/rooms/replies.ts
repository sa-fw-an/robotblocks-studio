import type { Reply } from '../json.ts';

export const DONE: Reply = { status: 200, body: {} };
export const NO_CONTENT: Reply = { status: 204, body: null };
export const BAD_REQUEST: Reply = { status: 400, body: { error: 'bad-request' } };
export const FORBIDDEN: Reply = { status: 403, body: { error: 'forbidden' } };
export const NOT_HOST: Reply = { status: 403, body: { error: 'not-host' } };
export const PASSWORD_NEEDED: Reply = { status: 403, body: { error: 'password-needed' } };
export const WRONG_PASSWORD: Reply = { status: 403, body: { error: 'wrong-password' } };
export const PASS_ENDED: Reply = { status: 403, body: { error: 'pass-ended' } };
export const NO_ROOM: Reply = { status: 404, body: { error: 'no-room' } };
export const BEHIND: Reply = { status: 409, body: { error: 'behind' } };
export const OLD_SNAPSHOT: Reply = { status: 409, body: { error: 'old-snapshot' } };
export const ROOM_FULL: Reply = { status: 409, body: { error: 'room-full' } };
export const DOOR_FULL: Reply = { status: 409, body: { error: 'door-full' } };
export const TOO_BIG: Reply = { status: 413, body: { error: 'too-big' } };
export const TOO_MANY: Reply = { status: 429, body: { error: 'too-many' } };
export const SERVER_FULL: Reply = { status: 503, body: { error: 'server-full' } };
