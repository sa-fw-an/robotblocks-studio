import express from 'express';
import type { ErrorRequestHandler, Request, RequestHandler, Router } from 'express';
import { callerGroup } from '../caller-group.ts';
import { fieldOf, statusOfError } from '../json.ts';
import type { Reply } from '../json.ts';
import { makeRateLimit } from '../rate-limit.ts';
import type { RateRule } from '../rate-limit.ts';
import { jsonBody, MANY_PARTS } from '../read-body.ts';
import type { BodySize } from '../read-body.ts';
import { addAsset, readAsset } from './assets.ts';
import { findWaiter, openDoorStream, stopWaiting } from './door.ts';
import { checkPassword, readEntry } from './entry.ts';
import { answerAsk, changeAccess, removePerson } from './host-calls.ts';
import { joinRoom } from './join-room.ts';
import { openStream } from './member-streams.ts';
import { savePlace } from './places.ts';
import { makeRefusals } from './refusals.ts';
import type { Refusals } from './refusals.ts';
import { BAD_REQUEST, DONE, FORBIDDEN, NO_ROOM, NOT_HOST } from './replies.ts';
import { TOO_BIG, TOO_MANY } from './replies.ts';
import {
  ASSET_BODY_BYTES,
  JOIN_RULE,
  MAKE_ROOM_RULE,
  MOST_UNSENT,
  PROJECT_BODY_BYTES,
  REFUSED_CALL_RULE,
  SMALL_BODY_BYTES,
  STEPS_BODY_BYTES,
  SWEEP_EVERY_MS,
} from './room-limits.ts';
import type { ServerLimits } from './room-limits.ts';
import type { Entry, Member, Room, Rooms } from './room-types.ts';
import { findCaller, makeRoom, makeRooms, removeMember, sweepRooms } from './rooms.ts';
import { makeAnswers } from './send-answer.ts';
import type { SendAnswer } from './send-answer.ts';
import { addSteps, readSeq, saveSnapshot } from './steps.ts';

type RoomRequest = Request<{ room: string }>;
type AssetParams = { room: string; hash: string };
type RoomHandler = RequestHandler<{ room: string }>;
/** What a member's call does once the member's key was checked. */
type MemberAction = (room: Room, member: Member, body: unknown) => Reply | Promise<Reply>;

function limitCallers(rule: RateRule, now: () => number, send: SendAnswer): RequestHandler {
  const isAllowed = makeRateLimit(rule, now);
  return (request, response, next) => {
    if (isAllowed(request.ip ?? '')) next();
    else send(response, () => TOO_MANY);
  };
}

// The reader of bodies, and Express for a path, mark one they can't read with a 4xx status.
function answerBadCall(refusals: Refusals): ErrorRequestHandler {
  return (error: unknown, request, response, next) => {
    const status = Number(statusOfError(error));
    const isCallersMistake = status >= 400 && status < 500;
    if (isCallersMistake) refusals.add(request.ip ?? '');
    // The server's own error answer also hangs up on a too-big body, which was never read.
    if (response.headersSent || !isCallersMistake || status === TOO_BIG.status) {
      next(error);
      return;
    }
    response.status(BAD_REQUEST.status).json(BAD_REQUEST.body);
  };
}

/** What stands in front of every member's route, before its body is read. `checkBig` is for the big bodies. */
type MemberGate = {
  send: SendAnswer;
  refusals: Refusals;
  knowRoom: RoomHandler;
  checkBig: RoomHandler;
};
type AddMemberRoute = (path: string, size: BodySize, act: MemberAction) => void;

function makeAddRoute(router: Router, rooms: Rooms, gate: MemberGate): AddMemberRoute {
  return (path, size, act) => {
    const answer: RoomHandler = async (request, response) => {
      const body: unknown = request.body;
      const caller = findCaller(rooms, request.params.room, body);
      if (caller === FORBIDDEN) gate.refusals.add(request.ip ?? '');
      const reply = 'status' in caller ? caller : await act(caller.room, caller.member, body);
      // A caller that hung up gets no answer.
      if (!response.destroyed) gate.send(response, () => reply);
    };
    const checkFirst = size.mostBytes > SMALL_BODY_BYTES ? gate.checkBig : gate.knowRoom;
    router.post(`/:room/${path}`, checkFirst, jsonBody(size), answer);
  };
}

const SMALL_BODY: BodySize = { mostBytes: SMALL_BODY_BYTES };

function addMemberRoutes(addRoute: AddMemberRoute, rooms: Rooms) {
  const stepsSize = { mostBytes: STEPS_BODY_BYTES, mostParts: MANY_PARTS };
  addRoute('steps', stepsSize, (room, member, body) => addSteps(rooms, room, member, body));
  addRoute('snapshot', { mostBytes: PROJECT_BODY_BYTES }, (room, _member, body) =>
    saveSnapshot(rooms, room, body),
  );
  addRoute('assets', { mostBytes: ASSET_BODY_BYTES }, (room, _member, body) =>
    addAsset(rooms, room, body),
  );
  addRoute('place', SMALL_BODY, savePlace);
  addRoute('leave', SMALL_BODY, (room, member) => {
    removeMember(rooms, room, member);
    return DONE;
  });
}

function addHostRoutes(addRoute: AddMemberRoute, rooms: Rooms) {
  const addHostRoute = (path: string, act: MemberAction) => {
    addRoute(path, SMALL_BODY, (room, member, body) =>
      room.hostId === member.id ? act(room, member, body) : NOT_HOST,
    );
  };
  addHostRoute('answer', (room, _host, body) => answerAsk(rooms, room, body));
  addHostRoute('access', (room, host, body) => changeAccess(rooms, room, host, body));
  addHostRoute('remove', (room, host, body) => removePerson(rooms, room, host, body));
}

function answerMake(rooms: Rooms, send: SendAnswer): RequestHandler {
  return async (request, response) => {
    const body: unknown = request.body;
    const hasAccess =
      fieldOf(body, 'access') !== undefined || fieldOf(body, 'password') !== undefined;
    const entry: Entry | Reply = hasAccess ? await readEntry(rooms, body) : { access: 'open' };
    if (response.destroyed) return;
    send(response, () =>
      'status' in entry ? entry : makeRoom(rooms, callerGroup(request.ip ?? ''), body, entry),
    );
  };
}

function answerJoin(rooms: Rooms, sendBig: SendAnswer): RoomHandler {
  return async (request, response) => {
    const body: unknown = request.body;
    const address = request.ip ?? '';
    const code = request.params.room;
    const room = rooms.byCode.get(code);
    const check = room === undefined ? {} : await checkPassword(rooms, room, body, address);
    // Someone who hung up while the password was checked must not take a place in the room.
    if (response.destroyed) return;
    sendBig(response, () => {
      const isStillHere = room !== undefined && rooms.byCode.get(code) === room;
      return isStillHere ? joinRoom(rooms, room, { body, address, check }) : NO_ROOM;
    });
  };
}

function answerDoor(rooms: Rooms, send: SendAnswer): RoomHandler {
  return (request, response) => {
    const room = rooms.byCode.get(request.params.room);
    const waiter = room === undefined ? NO_ROOM : findWaiter(room, request.query);
    if ('status' in waiter) send(response, () => waiter);
    else openDoorStream(waiter, response, rooms.now);
  };
}

function answerLeaveDoor(rooms: Rooms, send: SendAnswer): RoomHandler {
  return (request, response) => {
    send(response, () => {
      const room = rooms.byCode.get(request.params.room);
      if (room === undefined) return NO_ROOM;
      const waiter = findWaiter(room, request.body);
      if ('status' in waiter) return waiter;
      stopWaiting(room, waiter);
      return DONE;
    });
  };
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

function answerAsset(rooms: Rooms, sendBig: SendAnswer): RequestHandler<AssetParams> {
  return (request, response) => {
    sendBig(response, () => {
      const caller = findCaller(rooms, request.params.room, request.query);
      return 'status' in caller ? caller : readAsset(caller.room, request.params.hash);
    });
  };
}

/** The routes of live rooms, mounted at /api/rooms. Each call makes new rooms and rate limits, so each server has its own. */
export function makeRoomRouter(limits: ServerLimits, now: () => number): Router {
  const rooms = makeRooms(limits, now);
  const { send, sendBig } = makeAnswers(MOST_UNSENT);
  // One timer for every room. It never keeps a stopping server alive.
  setInterval(sweepRooms, SWEEP_EVERY_MS, rooms).unref();
  // Checked before the body is read, so only people with a room's code can make the server read a big one.
  const knowRoom: RoomHandler = (request, response, next) => {
    if (rooms.byCode.has(request.params.room)) next();
    else send(response, () => NO_ROOM);
  };
  const refusals = makeRefusals(REFUSED_CALL_RULE, now);
  // A caller with too many wrong keys or broken bodies can't make the server read more big ones. Small ones
  // are still read, so nobody behind the host's address can stop the host from removing people.
  const checkBig: RoomHandler = (request, response, next) => {
    if (refusals.hasTooMany(request.ip ?? '')) send(response, () => TOO_MANY);
    else knowRoom(request, response, next);
  };
  const router = express.Router();
  router.post(
    '/',
    limitCallers(MAKE_ROOM_RULE, now, send),
    jsonBody({ mostBytes: PROJECT_BODY_BYTES }),
    answerMake(rooms, send),
  );
  router.post(
    '/:room/join',
    limitCallers(JOIN_RULE, now, send),
    knowRoom,
    jsonBody(SMALL_BODY),
    answerJoin(rooms, sendBig),
  );
  const addRoute = makeAddRoute(router, rooms, { send, refusals, knowRoom, checkBig });
  addMemberRoutes(addRoute, rooms);
  addHostRoutes(addRoute, rooms);
  router.get('/:room/events', answerEvents(rooms, send));
  router.get('/:room/door', answerDoor(rooms, send));
  router.post('/:room/stop-waiting', knowRoom, jsonBody(SMALL_BODY), answerLeaveDoor(rooms, send));
  router.get('/:room/assets/:hash', answerAsset(rooms, sendBig));
  router.use(answerBadCall(refusals));
  return router;
}
