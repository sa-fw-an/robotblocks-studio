# server-check plugin

Says what the shared server offers, so a plugin that needs the server can switch off when there is none and say why. It adds no blocks. The Kernel switches it on when a plugin lists it in `needs`.

## How it works

- The app keeps one connection open to the server (`api.server.connection()`). The server says which features are on when it opens, and pings every 25 seconds.
- `checkFeature(name)` answers at once from that connection when it is open (`server-health.ts`). While it is still opening, or lost, it asks the server's `GET /health` once, and waits up to 3 seconds. No server, a slow server or a broken answer all give the reason `noAnswer`.
- `watchFeature(name, show)` calls `show` each time the connection opens, is lost or the address changes. It asks the server nothing, so a toolbar button or a tool stays live without a timer.
- `call(path, request)` calls one route of the server at the address set now (`server-call.ts`). A request with a `body` is a `POST` that sends JSON. It waits `waitMs`, or until the `stop` signal aborts, which also closes the connection, so the server can stop its work. It gives `{ isOk: true, value }` with the answer's JSON, or `{ isOk: false, error }` with the server's error code. No address, no server, a timeout, a stopped call or a broken answer all give `no-answer`. It never throws. `/health` is asked the same way.
- How to run the server and how a plugin uses this service: [server-backed-plugins.md](../../handbook/server-backed-plugins.md).

## Needs

None.

## Services it gives

- `server-check`: `checkFeature(feature)` gives `{ isOn: true, address }`, or `{ isOn: false, reason }` with the reason `noAddress`, `noAnswer` or `featureOff`. `watchFeature(feature, show)` gives the same to `show` on each change, and gives back a function that stops. `whyOff(reason)` gives words that explain the reason, in the app's language. `call(path, { body, waitMs, stop })` gives `{ isOk: true, value }` or `{ isOk: false, error }`.

## Messages it sends

None.
