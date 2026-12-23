# Server-backed plugins

Most plugins work alone in the browser. A few need a server: sharing projects with others, or asking an AI model. This page shows how such a plugin finds the server, and how it switches off when there is none.

The app must always work without a server. A plugin that needs one switches off its own parts and says why; everything else keeps working.

## Run the server on your computer

The server lives in `server/`. It is Node with Express, and may use only the few libraries its [README](../server/README.md) names.

```sh
cp server/.env.example server/.env   # once; fill in what you need
pnpm server
```

It listens at `http://localhost:8787`. Each part of it, like sharing, is a **server feature**, which is on only when its lines in `server/.env` are filled in. To see which are on:

```sh
curl http://localhost:8787/health
```

How to add a server feature: [server/README.md](../server/README.md).

## Tell the app where the server is

The **server address** comes from, in this order:

1. **Settings ▸ Online ▸ Server address**, typed by the person using the app.
2. `VITE_RBS_SERVER` in `apps/studio/.env.local`, read by `pnpm build` and the dev server. Git never keeps that file. The build's check for outside addresses allows this one.

   ```sh
   VITE_RBS_SERVER=http://localhost:8787
   ```

3. Neither: there is no server, and server-backed plugins switch off.

A plugin reads it with `api.server.address()`. It gives the address with no slash at the end, or `null`. Only an `http://` or `https://` address counts; one with a query (`?`) or a hash (`#`) is skipped.

## The connection

The app keeps one **connection** open to the server, from the moment it starts. The server says `hello` with the features that are on as soon as it opens, then a small `ping` every 25 seconds (`GET /events`). So the app knows at once when the server stops or starts, without asking again and again. Settings › Online shows it live: Connected, Connecting…, Lost connection, trying again, or Working on your own.

- A changed address closes the old connection and opens a new one by itself, half a second after the typing stops.
- With no word from the server for a minute, or when it goes away, the connection is lost. The app tries again after 2 seconds, then waits twice as long after each failed try, up to 15 seconds.
- A plugin reads it with `api.server.connection()` and hears each change with `api.server.watchConnection(listener)`. Most plugins use `server-check` instead, below.

The built app's security rules (its Content Security Policy, in `apps/studio/checks/page-security.ts`) let it call only:

- any `https://` address,
- `http://localhost` and `http://127.0.0.1`, on any port,
- the address in `VITE_RBS_SERVER`, if the app was built with one.

So a plain `http://` address on another computer, typed in Settings, is blocked by the page. Use `https://`, or build the app with that address. The dev server (`pnpm --filter @rbs/studio dev`) has no such rules, so try a change in a build too.

## Hidden until the server offers it

Give your plugin `serverFeature: 'share'` in `plugin.ts`. Until the server says it has that feature, the window hides its toolbar buttons, Home tiles, tools, blocks in the palettes, and its switch in Settings, More blocks and More tools. So nothing shows with no server address, with a server that never answers, or with the feature off in `server/.env`. All of it shows as soon as the server's hello lists the feature (`base/app/src/window/hidden-plugins.ts`). A project that already has your blocks still shows them. A piece with no `act` still draws, so it can open a dialog that says a server is needed.

A server that offered the feature and then goes away hides nothing, so a chat or a page in use stays: your plugin says why, as below. `offeredFeatures(api.server.connection())` gives the same list to a plugin that needs it, like the tour.

## Edit one project together

`api.sharing.start` shares the open project, so several apps can edit it at once. The `rooms` plugin uses it. The server gives each edit step a number, and every app takes in the same steps in the same order:

- `waiting()` gives the steps made here that have no number yet. Send them with `seq()`, the count of numbered steps this app has. If the server has newer ones, take those in first, then send again.
- `receive(steps)` takes in the next numbered steps, your own too. It puts the waiting steps back on top, and gives how many no longer fitted and were `dropped`.
- When `receive` throws, this app's project differs from the others'. Get the project from the server again and start with it as `agreedText`.
- Opening another project ends the sharing.
- `watchPlace(report)` tells you where this app's own pointer is in the workspace and which blocks are selected, or null for nowhere. It can come many times a second, so send only the newest one, now and then.
- `showPeople(people)` draws the others: a pointer with a name for each, and a ring round the blocks they selected. Give each person a colour from 0 to 7. Call it with an empty list when you leave.

The base checks every step that comes in, so a broken one never reaches the project.

## Switch off when there is no server

Don't ask the server yourself. The `server-check` plugin reads the connection, and tells you why a feature is off.

1. Add it to `needs` in `plugin.ts`:

   ```ts
   needs: ['server-check'],
   ```

2. Import its service type:

   ```ts
   import type { ServerCheckService } from '../server-check/services';
   ```

3. Check your server feature before you use it, like when your tool opens:

   ```ts
   const serverCheck = api.services.get<ServerCheckService>('server-check');
   const check = await serverCheck.checkFeature('share');
   if (!check.isOn) {
     showMessage(serverCheck.whyOff(check.reason));
     return;
   }
   const answer = await serverCheck.call('/projects', { body: project, waitMs: 30_000 });
   if (!answer.isOk) showMessage(wordsForError(answer.error));
   ```

   `call` sends a `body` as JSON in a `POST`, as the server asks of every call but a `GET` (it refuses others with 403). It gives `{ isOk: true, value }` with the answer's JSON, which you check before you use it, or `{ isOk: false, error }` with the server's error code. No server, a timeout or a broken answer give `no-answer`. It never throws. To let the person stop a long call, pass `stop`, an `AbortSignal`: when it aborts, the call ends with `no-answer`, and the server hears that the caller hung up. Keep your own table from each error code to your text key, like `PROBLEM_KEYS` in `plugins/ai/ask-ai.ts`. The server also refuses a call from a page that is not in `ALLOWED_ORIGINS` in `server/.env`, so add the address of each place the app runs from.

   A real one: the `planet` plugin checks `planet` for its item in the project menu (`plugins/planet/watch-planet.ts`).

`whyOff` gives words in the app's language for each reason:

| Reason | Means |
|---|---|
| `noAddress` | No server address is set. |
| `noAnswer` | The server does not answer in time, or its answer is broken. |
| `featureOff` | The server answers, but this server feature is not set up. |

`checkFeature` answers at once from the open connection. Only while the connection is still opening, or lost, does it ask the server once at `GET /health`, so a call made at that moment still gets a fresh answer.

## Show a toolbar button only when the server has your feature

A toolbar piece with `act` may give `watchButton`. The base calls it once, with your plugin's `api` and a `show` function, and draws the button the way each `show` says:

| State | The button |
|---|---|
| `{ kind: 'ready' }` | Drawn as usual. It can move into More when the toolbar is narrow. |
| `{ kind: 'greyed', why }` | Greyed. It stays in the tab order, and its tip and screen reader description say `why`. Pressing it does nothing. |
| `{ kind: 'hidden' }` | Not drawn. |

`watchButton` gives back a function that stops watching; the base calls it when the toolbar goes. Use `watchFeature`: it calls you each time the connection opens, is lost or the address changes, and asks the server nothing, so no timer is needed:

```ts
watchButton(api, show) {
  const serverCheck = api.services.get<ServerCheckService>('server-check');
  return serverCheck.watchFeature('share', (found) => {
    show(found.isOn ? { kind: 'ready' } : { kind: 'greyed', why: serverCheck.whyOff(found.reason) });
  });
},
```

An item in the project menu may give `watchItem`, which works the same way: the base calls it each time the menu opens, and a greyed item says `why` in place of its help line. See `plugins/planet/main.ts`.

## Don't

- **Don't** let a plugin break, or block the app, when there is no server.
- **Don't** put keys or secrets in the app. They stay in `server/.env`, and only the server uses them.
