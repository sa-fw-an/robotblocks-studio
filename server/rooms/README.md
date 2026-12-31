# The rooms feature

A room is one project that several people edit at the same time. The server gives every step (one change to the project) a number, and sends it to everyone in the room in that order. It never looks inside a step, so it knows nothing about blocks.

It is on when `ROOMS=on` in `server/.env`. There are no accounts and no list of rooms: people need the room's code, and the host chooses what else (see below). Rooms live in memory only. Nothing is written to disk, so when the server stops, every room is gone.

## How steps stay in order

- `seq` is how many steps the room has had. The first step is number 1.
- A sender says with `after` which step it had seen last. If the room has moved on, the server answers 409 `behind` and numbers nothing. The app takes in the new steps, puts its own on top and sends again.
- A sender that lost the answer sends the same step ids again and gets the number they already have.
- Each stream remembers the last step it was sent, and the next one always comes from the room's list. So a stream that opens with `after` while others are sending misses nothing and gets nothing twice.
- A room snapshot is the whole project after one step, sent by a member. A new member gets the newest one, and their stream brings the steps after it. When one comes, the steps up to the one before it are dropped.

The order of steps is adapted from ProseMirror's collaborative editing server: see [NOTICE.md](../../NOTICE.md).

## Who may come in

`access` says who may join. The host chooses it, and may change it later:

- `open`: anyone with the code.
- `password`: people who also know the password, of 6 to 64 characters.
- `ask`: people wait at the door until the host lets them in.

Making or joining a room also gives back a `pass`. Joining again with it skips the password and the asking, so a page that reloads goes straight back in, and is not in the list twice. A pass that ended because someone was removed gets 403 `pass-ended`; any other that is not good counts as none. Each member has a `color` from 0 to 7, so one person looks the same in everyone's app. It is the lowest one nobody here has, or with more than eight people one that the fewest have. The pass remembers it: someone who comes back gets the same one while it is free, and all tabs of one person share it.

- **Host.** Whoever made the room has the host's pass, and is host while here, in their newest tab. They always get in, even when ten others fill the room. While they are gone, the member here longest acts as host.
- **Removing** someone closes all their tabs and ends every pass that nobody here holds, except the host's: they may have more than one, from earlier visits. So others who are away just then must join again too. With the code of an `open` room, or the password, the removed person can come back as a new one: change `access` or the password to keep them out.
- **Changing `access`** counts for new people only. Passes given before stay good. Changing to `open` lets in everyone who waits; changing to `password` leaves them waiting for the host's answer.
- **What is kept.** Of a pass, only a hash, except that an answer with a new pass is kept until about 30 seconds after it was given, in case the stream was cut. Of a password, only a salted scrypt hash, which is slow to guess from. Neither is logged or sent to others. A room keeps about 100 passes; when it needs a new one, the oldest that nobody here holds goes, but never the host's.
- **Hashing takes time**, and other calls go on meanwhile. So when it is done, the server looks again: whether the room is still there, has space, and has the same password, and whether the host is still host.

What this does not stop: someone with the code of an `ask` room can fill its ten places at the door until the host turns them away. And wrong passwords count for an address and for the room, so a guesser can make a class behind the same address, or with many addresses everyone who is new, wait a minute. People with a pass don't have to.

## Where people are

A member's `place` is their pointer in the workspace and the blocks they selected. Only the newest is kept, with no number and no history. The first change goes out at once; what changes in the next 100 ms goes out together. A stream whose reader is slow is sent no places until it has caught up, and then only the newest.

## Routes

Every route is at `/api/rooms`. Bodies are JSON. Making or joining a room gives back a `member` id, which others see, and a `key`, which is that member's secret. A `name` loses its line breaks and direction marks, and needs something to see. Every other call needs both, except `door` and `stop-waiting`, which need the `waiting` id and `key` of someone who waits.

| Route | What |
|---|---|
| `POST /` | Body: `name`, `project` (the text of its `project.json`), and `access` (`open` when left out) with a `password` only for `password`. Makes a room: 201 `{ room, member, key, seq, pass }`. |
| `POST /:room/join` | Body: `name`, and `password` or `pass`. In an `ask` room without a good pass: 202 `{ waiting, key }`. Else `{ member, key, seq, project, pass, access }`: the newest snapshot and its number. Open the event stream with `after` set to that `seq` right away: it brings the steps since and who is here. |
| `GET /:room/door?waiting=&key=` | The event stream of someone who waits. After it is cut, open it again within 30 seconds. |
| `POST /:room/stop-waiting` | Body: the `waiting` id and `key` of someone who waits. They stop waiting, and the host no longer sees them. |
| `GET /:room/events?member=&key=&after=` | The event stream: every step after number `after`, then each new one. |
| `POST /:room/steps` | Body: `after`, `steps` (a list of `{ id, step }`). Numbers all of them or none: `{ seq }`. An empty list changes nothing: the app sends one to ask whether its place in the room is still good. |
| `POST /:room/snapshot` | Body: `seq`, `project`. Accepted from any member, and the server can't tell whether it is right. |
| `POST /:room/leave` | Leaves the room. The pass stays good. |
| `POST /:room/place` | Body: `place`, which is `{ x, y, blocks }` or `null` for nowhere. Answers 204, with no body. |
| `POST /:room/answer` | Host only. Body: `waiting`, `isLetIn`. 404 `not-found` when that person no longer waits. |
| `POST /:room/access` | Host only. Body: `access`, and `password` only for `password`. |
| `POST /:room/remove` | Host only. Body: `who`, a member id, but not your own. 404 `not-found` when they are not here. |
| `POST /:room/assets` | Body: `hash` (the SHA-256 of the bytes, in hex, as the app names a project's files), `data` (base64). Keeps a sound or picture. |
| `GET /:room/assets/:hash?member=&key=` | `{ data }`, or 404 `not-found` when nobody has sent it. |

| Event | When |
|---|---|
| `step` `{ seq, from, id, step }` | A step, also to the member who made it. |
| `members` `{ members: [{ member, name, color }], host, access }` | At the start and on each change, oldest member first. `host` is a member id. |
| `asking` `{ waiting: [{ waiting, name }] }` | Only to the host: at the start, on becoming host, and on each change. |
| `places` `{ places: { [member]: place } }` | At the start with everyone else, then those that changed. `null` for someone who left or is nowhere. |
| `removed` `{}` | The host removed this member. The stream ends. |
| `restart` `{}` | The steps after `after` are no longer kept: join again. The stream ends. |
| `ended` `{}` | The member has left the room. The stream ends. |
| `ping` `{}` | Every 25 seconds. |

The stream of someone who waits has its own events:

| Event | When |
|---|---|
| `let-in` `{ pass }` | The host let them in: join with this pass. The room can still be full. The stream ends. |
| `turned-away` `{}` | The host said no. The stream ends. |
| `ended` `{}` | They waited ten minutes, or the room ended. The stream ends. |
| `ping` `{}` | Every 25 seconds. |

| Error | Means |
|---|---|
| 400 `bad-request` | A field is missing or has the wrong shape. |
| 403 `forbidden` | The wrong member, waiting id or key. |
| 403 `not-host` | Only the host may do this. |
| 403 `password-needed`, `wrong-password` | The room has a password, and none or the wrong one was sent. |
| 403 `pass-ended` | The pass ended when the host removed someone: join without it. |
| 404 `no-room` | No such room, or it has ended. |
| 408 `too-slow` | The body stopped coming for 10 seconds: send it again. |
| 409 `behind` | Others' steps came first. |
| 409 `old-snapshot` | The snapshot is not newer than the one the room has. |
| 409 `room-full`, `door-full` | Ten people are in it, or already wait. |
| 413 `too-big` | A step, call, project or file is over its limit, or the room's files are. |
| 415 `packed` | The body is compressed: send it plain. |
| 429 `too-many` | Too many calls, or too many refused ones from this address: wait, then try again. Or the room keeps too many steps: send a snapshot first. |
| 503 `server-full` | The server, or the share of the caller who made the room, has no space for more rooms, steps or files, or too many big answers are still being read, or too many passwords are being hashed. |

## Limits

Each is a named number in `room-limits.ts`. The main ones:

| What | Limit |
|---|---|
| Members in a room | 10 |
| A step, a call with steps | 1 MB; 50 steps and 10 MB |
| A project, a file | 5 MB |
| Files in a room | 30 MB, 500 files |
| Steps a room keeps | 10,000, 20 MB |
| Rooms one caller may make | 100 in 10 minutes, 100 at once |
| Memory of the rooms one caller made | a quarter of `ROOMS_PROJECTS_MB`, and of `ROOMS_ASSETS_MB` |
| Joins by one caller | 120 a minute |
| Wrong passwords by one caller | 30 a minute for one room; 100 a minute for a room from all callers |
| Asking to come in, by one caller | 10 a minute for one room |
| Passwords being hashed at once | 100 in the whole server |
| Changes to who may join by one host | 30 a minute |
| People waiting at a room's door | 10, for 10 minutes each, or 30 seconds without a stream |
| Blocks in a place | 20, with ids of 64 characters |
| Refused calls by one caller: wrong keys and broken bodies | 100 a minute, then 429 before the body is read, on the routes with big bodies: `steps`, `snapshot` and `assets` |
| Calls by one member | 300 in 10 seconds |
| Open streams of one member | 2: a third closes the oldest |

The limits for the whole server are settings, in [.env.example](../.env.example): `ROOMS_MOST_ROOMS`, `ROOMS_PROJECTS_MB` and `ROOMS_ASSETS_MB`.

A member with no open stream and no accepted call for a minute has left. A room with nobody in it for ten minutes ends. A stream whose reader takes nothing between two pings is closed: the app opens a new one with its own `after`.

A caller is a network address, and a school often shares one. Behind a proxy, set `TRUST_PROXY=yes`, or everyone counts as one caller. The key is in the address of the three `GET` routes, so a proxy in front should not write query strings to its log.

## Files

| File | What |
|---|---|
| `room-router.ts` | The Express routes, with their body limits and rate limits. |
| `rooms.ts`, `join-room.ts`, `names.ts` | Making, leaving and ending a room, and checking a member's key; joining; reading a name. |
| `entry.ts`, `passwords.ts`, `passes.ts` | Who may come in: the host's choice, passwords and passes. |
| `door.ts` | The people who wait, their streams, and the host's answers. |
| `host-calls.ts` | What only the host may do. |
| `places.ts`, `assets.ts` | Where members are; the sounds and pictures. |
| `codes.ts`, `colors.ts` | Making ids and secrets, and comparing keys; choosing each person's color. |
| `steps.ts` | Checking and numbering steps, and keeping snapshots. |
| `step-history.ts` | The list of numbered steps of one room. |
| `member-streams.ts`, `stream-writes.ts` | The event streams of members, and writing to one. |
| `memory.ts` | Counting the memory rooms use, in all and for each caller who made some. |
| `refusals.ts` | Counting the calls refused to each caller. |
| `send-answer.ts` | Sending a JSON answer, and counting the ones not yet read. |
| `room-limits.ts`, `room-types.ts`, `replies.ts` | The limits, the types and the error answers. |

## Test

```sh
pnpm vitest run server/tests/rooms
```
