# server-check plugin

Asks the shared server what it offers, so a plugin that needs the server can switch off when there is none and say why. It adds no blocks. The Kernel switches it on when a plugin lists it in `needs`.

## How it works

- `checkFeature(name)` reads the server address (`api.server.address()`), then asks the server's `GET /health` which features are on (`server-health.ts`).
- It waits up to 3 seconds. No server, a slow server or a broken answer all give the reason `noAnswer`.
- `call(path, request)` calls one route of the server at the address set now (`server-call.ts`). A request with a `body` is a `POST` that sends JSON. It waits `waitMs`. It gives `{ isOk: true, value }` with the answer's JSON, or `{ isOk: false, error }` with the server's error code. No address, no server, a timeout or a broken answer all give `no-answer`. It never throws. `/health` is asked the same way.
- A good answer is kept for that address for 60 seconds (`KEEP_ANSWER_MS`), so the server is not asked on every check, and a feature switched on at the server is found within a minute. A failed check asks again next time, so a server started later is found. A new address in Settings is asked again too.
- How to run the server and how a plugin uses this service: [server-backed-plugins.md](../../handbook/server-backed-plugins.md).

## Needs

None.

## Services it gives

- `server-check`: `checkFeature(feature)` gives `{ isOn: true, address }`, or `{ isOn: false, reason }` with the reason `noAddress`, `noAnswer` or `featureOff`. `whyOff(reason)` gives words that explain the reason, in the app's language. `call(path, { body, waitMs })` gives `{ isOk: true, value }` or `{ isOk: false, error }`.

## Messages it sends

None.
