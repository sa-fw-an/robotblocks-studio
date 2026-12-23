import express from 'express';
import type { NextFunction, Request, RequestHandler, Response, Router } from 'express';
import { callerGroup } from '../caller-group.ts';
import { statusOfError } from '../json.ts';
import type { Reply } from '../json.ts';
import { makeRateLimit } from '../rate-limit.ts';
import type { RateRule } from '../rate-limit.ts';
import { addAsset, readAsset } from './assets.ts';
import { openStream } from './member-streams.ts';
import { BAD_REQUEST, DONE, NO_ROOM, TOO_BIG, TOO_MANY } from './replies.ts';
import {
  ASSET_BODY_BYTES,
  JOIN_RULE,
  MAKE_ROOM_RULE,
  MOST_UNSENT_BYTES,
  PROJECT_BODY_BYTES,
  SMALL_BODY_BYTES,
  STEPS_BODY_BYTES,
  SWEEP_EVERY_MS,
} from './room-limits.ts';
import type { ServerLimits } from './room-limits.ts';
import type { Member, Room, Rooms } from './room-types.ts';
import { findCaller, joinRoom, makeRoom, makeRooms, removeMember, sweepRooms } from './rooms.ts';
import { makeAnswers } from './send-answer.ts';
import type { SendAnswer } from './send-answer.ts';
import { addSteps, readSeq, saveSnapshot } from './steps.ts';

type RoomRequest = Request<{ room: string }>;
type RoomHandler = RequestHandler<{ room: string }>;
/** What a member's call does once the member's key was checked. */
type MemberAction = (room: Room, member: Member, body: unknown) => Reply;

function limitCallers(rule: RateRule, now: () => number, send: SendAnswer): RequestHandler {
  const isAllowed = makeRateLimit(rule, now);
  return (request, response, next) => {
    if (isAllowed(request.ip ?? '')) next();
    else send(response, () => TOO_MANY);
  };
}

// Express's JSON reader marks a body or path it can't read with a 4xx status.
function answerBadCall(error: unknown, _request: Request, response: Response, next: NextFunction) {
  const status = Number(statusOfError(error));
  // The server's own error answer also hangs up on a too-big body, which was never read.
  if (response.headersSent || !(status >= 400 && status < 500) || status === TOO_BIG.status) {
    next(error);
    return;
  }
  response.status(BAD_REQUEST.status).json(BAD_REQUEST.body);
}

function addMemberRoutes(router: Router, rooms: Rooms, send: SendAnswer, knowRoom: RoomHandler) {
  const addRoute = (path: string, mostBytes: number, act: MemberAction) => {
    const answer: RoomHandler = (request, response) => {
      const body: unknown = request.body;
      send(response, () => {
        const caller = findCaller(rooms, request.params.room, body);
        return 'status' in caller ? caller : act(caller.room, caller.member, body);
      });
    };
    router.post(`/:room/${path}`, knowRoom, express.json({ limit: mostBytes }), answer);
  };
  addRoute('steps', STEPS_BODY_BYTES, (room, member, body) => addSteps(rooms, room, member, body));
  addRoute('snapshot', PROJECT_BODY_BYTES, (room, _member, body) =>
    saveSnapshot(rooms, room, body),
  );
  addRoute('assets', ASSET_BODY_BYTES, (room, _member, body) => addAsset(rooms, room, body));
  addRoute('leave', SMALL_BODY_BYTES, (room, member) => {
    removeMember(rooms, room, member);
    return DONE;
  });
}

function answerEvents(rooms: Rooms, send: SendAnswer): RoomHandler {
  return (request: RoomRequest, response) => {
    const caller = findCaller(rooms, request.params.room, request.query);
    if ('status' in caller) {
      send(response, () => caller);
      return;
    }
    const text = request.query.after;
    // Number('') is 0, so an empty one is refused first.
    const after = text === '' ? undefined : readSeq(caller.room, Number(text));
    if (after === undefined) send(response, () => BAD_REQUEST);
    else openStream(caller.room, caller.member, response, { after, now: rooms.now });
  };
}

/** The routes of live rooms, mounted at /api/rooms. Each call makes new rooms and rate limits, so each server has its own. */
export function makeRoomRouter(limits: ServerLimits, now: () => number): Router {
  const rooms = makeRooms(limits, now);
  const { send, sendBig } = makeAnswers(MOST_UNSENT_BYTES);
  // One timer for every room. It never keeps a stopping server alive.
  setInterval(sweepRooms, SWEEP_EVERY_MS, rooms).unref();
  // Checked before the body is read, so only people with a room's code can make the server read a big one.
  const knowRoom: RoomHandler = (request, response, next) => {
    if (rooms.byCode.has(request.params.room)) next();
    else send(response, () => NO_ROOM);
  };
  const router = express.Router();
  router.post(
    '/',
    limitCallers(MAKE_ROOM_RULE, now, send),
    express.json({ limit: PROJECT_BODY_BYTES }),
    (request, response) => {
      send(response, () => makeRoom(rooms, callerGroup(request.ip ?? ''), request.body));
    },
  );
  router.post(
    '/:room/join',
    limitCallers(JOIN_RULE, now, send),
    knowRoom,
    express.json({ limit: SMALL_BODY_BYTES }),
    (request: RoomRequest, response) => {
      sendBig(response, () => {
        const room = rooms.byCode.get(request.params.room);
        return room === undefined ? NO_ROOM : joinRoom(rooms, room, request.body);
      });
    },
  );
  addMemberRoutes(router, rooms, send, knowRoom);
  router.get('/:room/events', answerEvents(rooms, send));
  router.get('/:room/assets/:hash', (request, response) => {
    sendBig(response, () => {
      const caller = findCaller(rooms, request.params.room, request.query);
      return 'status' in caller ? caller : readAsset(caller.room, request.params.hash);
    });
  });
  router.use(answerBadCall);
  return router;
}
