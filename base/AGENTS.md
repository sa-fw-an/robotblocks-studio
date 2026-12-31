# Rules for the base

These add to the rules in the root [AGENTS.md](../AGENTS.md). How-to page: [change-the-base.md](../handbook/change-the-base.md).

## Ask first

Open an issue before you change the base. If a plugin can do it with what the base already offers, do it in a plugin.

## Layers

```text
App  →  Engine  →  Program  →  Kernel  →  Plugin API
```

Each layer imports only the layers to its right. The base never imports a plugin and never imports `apps/studio`.

## No feature words

Lint fails on these whole words, and their plurals, in any name, text or comment in `base/`:

```text
note  pitch  tempo  beat  turtle  drum  instrument  music  broadcast
```

So `noteLength` fails, but `heartbeat`, `notebook` and the browser's `BroadcastChannel` pass.

Write in general words: thread, booking, sprite, value, trigger. If you can't explain a change without a feature word, it belongs in a plugin.

## The Plugin API

- Every plugin depends on it. Add, don't change: a new optional field is fine, a renamed or removed one breaks plugins.
- Every public export gets one short doc line saying what it is for.
- A breaking change raises `PLUGIN_API_VERSION` and updates every plugin in the same change.

## Time

- `base/engine` never uses `Date.now()`, `setTimeout` or `setInterval` for program timing. It uses the clock it is handed.
- The one timer that wakes the engine lives in `apps/studio` and never decides when a block runs.

## Words and colours

- Words a user sees: `base/app/text/`. Keys go in `en.json`, `es.json` and `ar.json`.
- Colour values: only in `base/app/src/themes/`.

## Tests

Each layer tests in its own `tests/` folder. A base change can break plugins far away, so run all of `pnpm check`.
