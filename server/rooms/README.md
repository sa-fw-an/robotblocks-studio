# The rooms feature

A room is one project that several people edit at the same time. The server gives every step (one change to the project) a number, and sends it to everyone in the room in that order. It never looks inside a step, so it knows nothing about blocks.

It is on when `ROOMS=on` in `server/.env`. There are no accounts: whoever has the room's code can join. Rooms live in memory only. Nothing is written to disk, so when the server stops, every room is gone.

## How steps stay in order

- `seq` is how many steps the room has had. The first step is number 1.
- A sender says with `after` which step it had seen last. If the room has moved on, the server answers 409 `behind` and numbers nothing. The app takes in the new steps, puts its own on top and sends again.
- A sender that lost the answer sends the same step ids again and gets the number they already have.
- Each stream remembers the last step it was sent, and the next one always comes from the room's list. So a stream that opens with `after` while others are sending misses nothing and gets nothing twice.
- A room snapshot is the whole project after one step, sent by a member. A new member gets the newest one, and their stream brings the steps after it. When one comes, the steps up to the one before it are dropped.

The order of steps is adapted from ProseMirror's collaborative editing server: see [NOTICE.md](../../NOTICE.md).

## Where people are

A member's `place` is their pointer in the workspace and the blocks they selected. Only the newest is kept, with no number and no history. The first change goes out at once; what changes in the next 100 ms goes out together. A stream whose reader is slow is sent no places until it has caught up, and then only the newest.

## Routes

Every route is at `/api/rooms`. Bodies are JSON. Making or joining a room gives back a `member` id, which others see, and a `key`, which is that member's secret. Every other call needs both.

| Route | What |
|---|---|
| `POST /` | Body: `name`, `project` (the text of its `project.json`). Makes a room: 201 `{ room, member, key, seq }`. |
| `POST /:room/join` | Body: `name`. Answers `{ member, key, seq, project }`: the newest snapshot and its number. Open the event stream with `after` set to that `seq` right away: it brings the steps since and who is here. |
| `GET /:room/events?member=&key=&after=` | The event stream: every step after number `after`, then each new one. |
| `POST /:room/steps` | Body: `after`, `steps` (a list of `{ id, step }`). Numbers all of them or none: `{ seq }`. An empty list changes nothing: the app sends one to ask whether its place in the room is still good. |
| `POST /:room/snapshot` | Body: `seq`, `project`. Accepted from any member, and the server can't tell whether it is right. |
| `POST /:room/leave` | Leaves the room. |
| `POST /:room/place` | Body: `place`, which is `{ x, y, blocks }` or `null` for nowhere. Answers 204, with no body. |
| `POST /:room/assets` | Body: `hash` (the SHA-256 of the bytes, in hex, as the app names a project's files), `data` (base64). Keeps a sound or picture. |
| `GET /:room/assets/:hash?member=&key=` | `{ data }`, or 404 `not-found` when nobody has sent it. |

| Event | When |
|---|---|
| `step` `{ seq, from, id, step }` | A step, also to the member who made it. |
| `members` `{ members: [{ member, name }] }` | At the start and on each change, oldest member first. |
| `places` `{ places: { [member]: place } }` | At the start with every place there is, then those that changed. `null` for someone who left or is nowhere. |
| `restart` `{}` | The steps after `after` are no longer kept: join again. The stream ends. |
| `ended` `{}` | The member has left the room. The stream ends. |
| `ping` `{}` | Every 25 seconds. |

| Error | Means |
|---|---|
| 400 `bad-request` | A field is missing or has the wrong shape. |
| 403 `forbidden` | The wrong member or key. |
| 404 `no-room` | No such room, or it has ended. |
| 409 `behind` | Others' steps came first. |
| 409 `old-snapshot` | The snapshot is not newer than the one the room has. |
| 409 `room-full` | Ten people are in it. |
| 413 `too-big` | A step, call, project or file is over its limit, or the room's files are. |
| 429 `too-many` | Too many calls, or too many refused ones from this address: wait, then try again. Or the room keeps too many steps: send a snapshot first. |
| 503 `server-full` | The server, or the share of the caller who made the room, has no space for more rooms, steps or files, or too many big answers are still being read. |

## Limits

Each is a named number in `room-limits.ts`. The main ones:

| What | Limit |
|---|---|
| Members in a room | 10 |
| A step, a call with steps | 1 MB; 50 steps and 10 MB |
| A project, a file | 5 MB |
| Files in a room | 30 MB, 500 files |
| Steps a room keeps | 10,000, 20 MB |
| Rooms one caller may make | 30 in 10 minutes, 50 at once |
| Memory of the rooms one caller made | a quarter of `ROOMS_PROJECTS_MB`, and of `ROOMS_ASSETS_MB` |
| Joins by one caller | 60 a minute |
| Refused calls by one caller: wrong keys and broken bodies | 100 a minute, then 429 before the body is read |
| Calls by one member | 300 in 10 seconds |
| Blocks in a place | 20, with ids of 64 characters |
| Open streams of one member | 2: a third closes the oldest |

The limits for the whole server are settings, in [.env.example](../.env.example): `ROOMS_MOST_ROOMS`, `ROOMS_PROJECTS_MB` and `ROOMS_ASSETS_MB`.

A member with no open stream and no accepted call for a minute has left. A room with nobody in it for ten minutes ends. A stream whose reader takes nothing between two pings is closed: the app opens a new one with its own `after`.

A caller is a network address, and a school often shares one. Behind a proxy, set `TRUST_PROXY=yes`, or everyone counts as one caller. The key is in the address of the two `GET` routes, so a proxy in front should not write query strings to its log.

## How many people one server carries

One process does all the work, on one processor core. Measured once on an Apple M2 with everything on the same computer, so with no real network, small steps of about 300 bytes, and projects of 50 KB:

| Rooms × people, steps each | Step delay: middle, 95 in 100 under | Processor | Memory |
|---|---|---|---|
| 200 × 5, 2 a second | 0.5 ms, 6 ms | 20% of a core | 220 MB |
| 500 × 5, 2 a second | 1.2 ms, 10 ms | 47% of a core | 324 MB |

So one process carries the default 500 rooms with room to spare. The delay includes sending again after `behind`. A step is made into event text once, and its cost depends only on the people in its own room. Big steps, projects and files cost more: the memory settings above are the most they may keep.

Each open stream is one open file for the system. For thousands of people, raise its limit before starting the server, like `ulimit -n 20000`.

To run more than one process, all calls for one room must reach the same process, since each keeps its own rooms. The room's code is in the path of every call but the first, so a proxy could choose the process by it. Making a room is the hard part: the server picks the code, so the proxy can't know it yet. Nothing here does this today.

## Files

| File | What |
|---|---|
| `room-router.ts` | The Express routes, with their body limits and rate limits. |
| `rooms.ts` | Making, joining, leaving and ending a room, and checking a member's key. |
| `steps.ts` | Checking and numbering steps, and keeping snapshots. |
| `step-history.ts` | The list of numbered steps of one room. |
| `member-streams.ts`, `stream-writes.ts` | The event streams of members, and writing to one. |
| `codes.ts` | Making ids and secrets, and comparing keys. |
| `places.ts` | Where members are. |
| `assets.ts` | The sounds and pictures. |
| `memory.ts` | Counting the memory rooms use, in all and for each caller who made some. |
| `refusals.ts` | Counting the calls refused to each caller. |
| `send-answer.ts` | Sending a JSON answer, and counting the ones not yet read. |
| `room-limits.ts`, `room-types.ts`, `replies.ts` | The limits, the types and the error answers. |

## Test

```sh
pnpm vitest run server/tests/rooms
```
