# Server

A small local server for the plugins that need one, like sharing projects or asking an AI model. The app works without it: those plugins switch off when no server answers. How a plugin finds the server and switches off: [server-backed-plugins.md](../handbook/server-backed-plugins.md).

It is Node and TypeScript, on [Express](https://expressjs.com). Besides Node's built-in parts it may use only express, express-rate-limit, octokit (GitHub's client) and jsonwebtoken (only in `git-planet/`); lint checks this. Node runs the `.ts` files as they are, by stripping the types.

## Run it

```sh
cp server/.env.example server/.env   # once; fill in what you need
pnpm server
```

It listens at <http://127.0.0.1:8787>, which only this computer can reach. For a server people on the internet can reach, see [run-a-public-server.md](../handbook/run-a-public-server.md). Check it with:

```sh
curl http://127.0.0.1:8787/health
```

```json
{ "ok": true, "features": [] }
```

`features` lists the features that are on.

## The connection

The app keeps one connection open to the server at `GET /events`, an event stream (the browser's EventSource). The server sends `hello` with the features that are on as soon as it opens, then `ping` every 25 seconds, so the app can tell a stopped server from a quiet one (`routes/events.ts`). The app asks nothing else to know what the server offers.

- It follows the same CORS rules as every route.
- It is one long call, so the rate limits do not count its pings.
- One caller may hold at most 300 open at once (`MOST_OPEN_CONNECTIONS`), counted by `callerGroup`; the 301st gets 429. A school often shares one address, so that fits a few classes, and it still stops a broken page from piling them up. Each browser tab has its own connection.
- A connection that closes, like a tab that shuts, is cleaned up at once.

## Settings

Node reads `server/.env` when the server starts (its `--env-file-if-exists` flag). Every variable is in [.env.example](.env.example), with what it does. `server/.env` holds secrets, like an AI key, so git never keeps it. Neither does `server/data/`, nor a `.pem` key file in `server/`.

| Variable | What |
|---|---|
| `PORT` | The port. Default 8787. |
| `HOST` | Who can reach the server. Default `127.0.0.1`: this computer only. `0.0.0.0` lets other computers on the network in. |
| `ALLOWED_ORIGINS` | The app pages allowed to call the server, split by commas. Default: the dev app and the preview. |
| `PUBLIC` | `yes` when people on the internet can reach the server. Then it starts only with safe settings ([run-a-public-server.md](../handbook/run-a-public-server.md)). An https address in `ALLOWED_ORIGINS` means the same. Default: off. |
| `TRUST_PROXY` | `yes` when the server sits behind a proxy, like a tunnel or a web server in front of it. Then a caller's address is the last one in the `X-Forwarded-For` header, the one the proxy adds. A caller can write the ones before it, so they are never used. Default: off. |
| others | Each feature reads its own, like `AI_MODEL` or `GIT_PLANET`. |

## Files

| File | What |
|---|---|
| `main.ts` | Reads the settings and starts listening. |
| `config.ts` | Reads `PORT`, `HOST`, `PUBLIC`, `ALLOWED_ORIGINS` and `TRUST_PROXY`, and keeps the rest for the features. Reading a count from any of them (`readCount`). |
| `public-check.ts` | Stops a public server from starting with settings that are only safe on your own computer. |
| `start-server.ts` | Makes the Express app: CORS, finding the route, reading the body, answering, and mounting each router feature. |
| `routes.ts` | The types of a route, a feature and a router feature, and `findHandler`. |
| `json.ts` | Sending a JSON answer. Reading one field of a JSON body (`fieldOf`), and a text field, trimmed before its length is checked (`readTrimmedText`). |
| `read-body.ts` | Reads every JSON body, for all features: never a packed one (415), never one that is too big or has too many parts (413, counted by `json-parts.ts` before it is parsed), and none that goes quiet for 10 seconds (408). |
| `body-guard.ts` | Counts the bytes of bodies in memory as they come in: past 50 MB from one caller or 200 MB from all, a call gets 503 `busy`. `shares.ts` does the counting. |
| `unsent-answers.ts` | Counts big answers until their callers have read them, for rooms and Planet, and cuts off a reader that takes nothing for a minute, or isn't done after two. |
| `open-calls.ts` | Lets one caller keep 700 calls open at once, event streams too, then answers 429. |
| `cors.ts` | The headers that let an allowed app page read the answers. |
| `container/` | The public server's containers: the image, the door, the exit and their settings, and the script that backs up Planet. |
| `moderate-planet.ts` | The command that lists reports, projects, accounts and reported playlists, and deletes a project, an account or a playlist from Planet. |
| `features.ts` | The list of every feature. |
| `caller-group.ts` | The group a caller's address counts in: an IPv6 address by its /56, any other as itself. |
| `rate-limit.ts` | Counts each caller's calls in a window of time, for routes anyone can call. A caller quiet for a whole window is forgotten. |
| `rooms/` | The `rooms` feature's parts: several people editing one project together. |
| `routes/` | One file for each feature, plus `health.ts` and `events.ts`, the connection the app keeps open. |
| `ai/` | The `ai` feature's parts: asking any AI provider, what the app tells it about its blocks, and each AI tool's question. |
| `git-planet/` | The `planet` feature's parts: sharing projects as GitHub repos. |

## Planet

Planet shares projects: each one is a public repo in a GitHub organisation, with its save, a picture and its history of commits. Anyone can find, like, download, fork and report a project; only its maker, signed in with a username and a password, can change, publish or hide it. People can put shared projects in playlists, a feature of its own (`planet-playlists`) that is on with Planet. It is on when `GIT_PLANET=on`, and its routes are at `/api/github`. Until you switch it with `GITHUB_MODE=real` and the GitHub App settings, it uses a local stand-in for GitHub that keeps every repo in `server/data/git-planet/`, so nothing is published. How it works, its settings and routes: [git-planet/README.md](git-planet/README.md).

## Live rooms

Live rooms let several people edit one project together: the server puts everyone's steps in one order and sends them to everyone in the room. It is on when `ROOMS=on`, and its routes are at `/api/rooms`. Rooms live in memory only: nothing is written to disk, and a server that stops ends every room. The host chooses who may join: anyone with the link, people with the password, or people they let in. Once inside, everyone's edits are trusted alike: a new copy of the whole project (`/snapshot`) is accepted from any member, and people who join later start from it. How it works, its limits and routes: [rooms/README.md](rooms/README.md).

## Add a server feature

A server feature is one file in `routes/`. It has a name, and gives its routes only when its variables are filled in:

```ts
import type { Feature } from '../routes.ts';

export const echo: Feature = {
  name: 'echo',
  makeRoutes(environment) {
    const word = environment.ECHO_WORD;
    if (word === undefined || word === '') return null;
    return {
      'GET /echo': () => Promise.resolve({ status: 200, body: { word } }),
      'POST /echo': (request) => Promise.resolve({ status: 200, body: { got: request.body ?? null } }),
    };
  },
};
```

Then:

1. Add it to the list in `features.ts`.
2. Add its variables to `.env.example`, each with a comment.
3. Add a test in `tests/`. `tests/server.test.ts` shows how to start the server on a free port and call it.

How routes work:

- A route's key is a method and a path, like `'GET /health'`. Paths match exactly; for a part that changes, use the query, like `/projects?id=12`, read with `request.url.searchParams`.
- An app page may call with `GET`, `POST` or `PUT` (`cors.ts`). A call with any method but `GET` must send `content-type: application/json`, and come from a page in `ALLOWED_ORIGINS` or from no page at all, like `curl` or another program on this computer. Anything else gets 403. This stops another website from making the person's browser change things on the server: a page can't send JSON to another site without the browser asking the server first.
- `request.body` is the JSON the app sent, already read, or `undefined`. It comes from outside: check it before you use it.
- `request.callerAddress` is the caller's network address, like `127.0.0.1`, to limit how often one caller may ask. Behind a proxy every call comes from the proxy, so all callers share one address and one limit, unless `TRUST_PROXY=yes`. Only set it when a proxy is really there: any caller can write `X-Forwarded-For`. People behind a school's shared internet (NAT) always share one address.
- Rate limits count callers by `callerGroup` (`caller-group.ts`), Planet's too, through express-rate-limit. An IPv6 address counts by its /56, since one home often holds a whole /56 and can change address inside it.
- `request.hungUp` is an `AbortSignal` that aborts when the caller closes the connection, like when a learner presses Stop. Give it to long work, like a `fetch`, so the work ends too.
- Answer `{ status, body }`. The server sends the body as JSON.
- If a route throws, or anything else fails while answering (like a caller hanging up mid-body), the server answers 500 with `{ "error": "server-error" }` when it still can, and keeps running.
- Broken JSON gets 400, and an unknown route 404. A body over 5 MB (10 MB for a save on Planet) gets 413 as soon as the server sees it is too big, and the connection closes.
- A caller gets 20 seconds to send its headers and 120 for its body, and 3000 connections may be open at once.
- Keep a feature's files in `server/data/`, like Planet's `data/projects.sqlite`.
- A feature with many routes, or paths with parts that change, can bring its own Express router instead: a `RouterFeature` (`routes.ts`) with the `path` it is mounted at, like Planet's `routes/planet.ts`.

`node:sqlite` is built into Node 26, so a feature that keeps many records can use it without a library.

## The ai feature

The AI tools ask any AI provider through the server, so the key stays in `server/.env`. How it
works, its settings and routes, and how to try it: [ai/README.md](ai/README.md).

## Test

```sh
pnpm vitest run server
```
