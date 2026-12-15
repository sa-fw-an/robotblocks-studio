# Server

A small local server for the plugins that need one, like sharing projects or asking an AI model. The app works without it: those plugins switch off when no server answers. How a plugin finds the server and switches off: [server-backed-plugins.md](../handbook/server-backed-plugins.md).

It is plain Node and TypeScript. It uses only Node's built-in parts (`node:http` and friends), never a library. Node runs the `.ts` files as they are, by stripping the types.

## Run it

```sh
cp server/.env.example server/.env   # once; fill in what you need
pnpm server
```

It listens at <http://127.0.0.1:8787>, which only this computer can reach. Check it with:

```sh
curl http://127.0.0.1:8787/health
```

```json
{ "ok": true, "features": [] }
```

`features` lists the features that are on.

## Settings

Node reads `server/.env` when the server starts (its `--env-file-if-exists` flag). Every variable is in [.env.example](.env.example), with what it does. `server/.env` holds secrets, like an AI key, so git never keeps it. Neither does `server/data/`.

| Variable | What |
|---|---|
| `PORT` | The port. Default 8787. |
| `HOST` | Who can reach the server. Default `127.0.0.1`: this computer only. `0.0.0.0` lets other computers on the network in. |
| `ALLOWED_ORIGINS` | The app pages allowed to call the server, split by commas. Default: the dev app and the preview. |
| `TRUST_PROXY` | `yes` when the server sits behind a proxy, like a tunnel or a web server in front of it. Then a caller's address is the last one in the `X-Forwarded-For` header, the one the proxy adds. A caller can write the ones before it, so they are never used. Default: off. |
| others | Each feature reads its own, like `AI_MODEL`. |

## Files

| File | What |
|---|---|
| `main.ts` | Reads the settings and starts listening. |
| `config.ts` | Reads `PORT`, `HOST`, `ALLOWED_ORIGINS` and `TRUST_PROXY`, and keeps the rest for the features. |
| `start-server.ts` | Makes the HTTP server: CORS, finding the route, reading the body, answering. |
| `routes.ts` | The types of a route and a feature, and `findHandler`. |
| `json.ts` | Reading a JSON body and sending a JSON answer. Reading one field of it (`fieldOf`), and a text field, trimmed before its length is checked (`readTrimmedText`). |
| `cors.ts` | The headers that let an allowed app page read the answers. |
| `features.ts` | The list of every feature. |
| `caller-group.ts` | The group a caller's address counts in: an IPv6 address by its /64, any other as itself. |
| `rate-limit.ts` | Counts each caller's calls in a window of time, for routes anyone can call. A caller quiet for a whole window is forgotten. |
| `routes/` | One file for each feature, plus `health.ts`. A bigger feature splits into files that start with its name, like `planet-store.ts`. |
| `ai/` | The `ai` feature's parts: asking any AI provider, and each AI tool's question. |

## Planet

Planet shares projects: anyone can publish one, find it, open it and remix it. There are no accounts. Publishing gives back a secret **owner key**; the app keeps it in that browser, and only it can update or delete the project. The server keeps only a hash of the key.

It is on when `PLANET=on`. Its projects, with their thumbnails, are rows in `DATA_DIR/planet.sqlite`, through Node's built-in `node:sqlite`.

Each project has a history of **versions**, like a small git: publishing makes version 1, and each **Save this moment** adds the next one with a short message. Every version keeps its own save file, in the `versions` table. A database made by an older server is upgraded as it opens: each project's one save file becomes its version 1 (`planet-upgrade.ts`).

| Route | What |
|---|---|
| `POST /planet/publish` | Body: `title`, `description`, `tags` (up to 5 short words), `file` (the project's save file, as base64, up to 3 MB) and `thumbnail` (a small PNG as a data URL, or `null`). Answers 201 `{ id, ownerKey }`. |
| `POST /planet/remix?id=&version=` | Like publish, for a changed copy of project `id`. The new project records `remixedFrom` and `remixedFromVersion`; with no `version`, the newest. |
| `GET /planet/projects` | One page of 12, as `{ projects, hasMore }`, without the save files. Query: `text` (words in the title or description), `tag`, `order` (`newest` or `remixed`) and `page`. |
| `GET /planet/project?id=` | One project, with its newest save `file` as base64. A project also gives `created`, `updated`, `versions` (how many), and `remixedFromTitle` while its source can be seen. |
| `POST /planet/update?id=` | Body: what publish takes, plus `ownerKey`. Changes the words and picture, and puts the save file in place of the newest version's. |
| `POST /planet/save?id=` | Save this moment. Body: `ownerKey`, `message` (1 to 100 letters), `file` and `thumbnail`. Adds the next version and answers 201 `{ number }`. |
| `GET /planet/versions?id=` | `{ project, versions }`: the project as the list shows it, and its versions newest first as `{ number, message, created }`. |
| `GET /planet/version?id=&version=` | One version, with its save `file` as base64. |
| `POST /planet/delete?id=` | Body: `{ ownerKey }`. |
| `POST /planet/report?id=` | Counts a report, once per caller (an IPv6 /64 is one caller). After 3 reports the project is hidden. The server keeps who reported only as an HMAC (a hash with a secret) of the address, with a random secret it makes once and keeps in the database. |
| `POST /planet/hide?id=`, `/planet/unhide?id=` | Body: `{ adminKey }`, the `ADMIN_KEY` from `server/.env`. With none set, nobody can. Unhiding clears the reports. |

Every input is checked: a wrong one answers 400 with an error code like `bad-title`, a wrong key 403, a missing or hidden project 404. One caller may publish 20 times, save 60 moments and report 20 times an hour; more answers 429. When the save files of every version and the pictures together reach `PLANET_MAX_BYTES` (default 500 MB), publish, remix, save and an update that makes a project bigger answer 507 `{ "error": "planet-full" }`.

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
- A call with any method but `GET` must send `content-type: application/json`, and come from a page in `ALLOWED_ORIGINS` or from no page at all, like `curl` or another program on this computer. Anything else gets 403. This stops another website from making the person's browser change things on the server: a page can't send JSON to another site without the browser asking the server first.
- `request.body` is the JSON the app sent, already read, or `undefined`. It comes from outside: check it before you use it.
- `request.callerAddress` is the caller's network address, like `127.0.0.1`, to limit how often one caller may ask. Behind a proxy every call comes from the proxy, so all callers share one address, unless `TRUST_PROXY=yes`. Only set it when a proxy is really there: any caller can write `X-Forwarded-For`. Rate limits and Planet's reports count callers by `callerGroup` (`caller-group.ts`): an IPv6 address by its /64, since one home or phone often holds a whole /64 and can change address inside it. So behind a proxy, or a school's shared internet (NAT), everyone shares one address and one limit, unless the proxy is trusted.
- Answer `{ status, body }`. The server sends the body as JSON.
- If a route throws, or anything else fails while answering (like a caller hanging up mid-body), the server answers 500 with `{ "error": "server-error" }` when it still can, and keeps running. Broken JSON gets 400, a body over 5 MB gets 413 as soon as the server sees it is too big, and the connection closes, an unknown route gets 404.
- Keep a feature's files in `DATA_DIR` (default `server/data/`).

`node:sqlite` is built into Node 26, so a feature that keeps many records can use it without a library.

## The ai feature

The AI tools ask any AI provider through the server, so the key stays in `server/.env`. How it
works, its settings and routes, and how to try it: [ai/README.md](ai/README.md).

## Test

```sh
pnpm vitest run server
```
