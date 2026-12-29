# Use another plugin

Plugins never import each other's code. They talk through **services** ("do this for me") and **messages** ("this happened").

## Call another plugin's service

1. Add the plugin to `needs` in your `plugin.ts`:

   ```ts
   needs: ['stage'],
   ```

   If your plugin works without it, use `optionalNeeds: ['stage']` instead.

2. Import only the service's **type**, from that plugin's `services.ts`:

   ```ts
   import type { StageService } from '../stage/services';
   ```

3. Get the service.

   In a block:

   ```ts
   const stage = ctx.service<StageService>('stage');
   ```

   In `start`:

   ```ts
   start(api) {
     const stage = api.services.get<StageService>('stage');
   },
   ```

   For an optional need, use `find`. It gives `undefined` when that plugin is off:

   ```ts
   const notes = api.services.find<MusicNotesService>('music.notes');
   ```

## Offer a service

1. Write the type in `services.ts`. Give each function one short doc line:

   ```ts
   /** The `wiggle` service: how far each stack has wiggled. */
   export type WiggleService = {
     /** How many times this stack's blocks have wiggled in this run. */
     countOf(stack: BlockId): number;
   };
   ```

2. Write the code in a file named after what it does, like `wiggle-counts.ts`.

3. Provide it in `start`, under your plugin's name or `yourplugin.something`:

   ```ts
   start(api) {
     api.services.provide('wiggle', makeWiggleService(api));
   },
   ```

`services.ts` holds types only. It is the one file other plugins may import from yours.

## Send a message

1. List its short name in `main.ts`:

   ```ts
   messages: ['paused'],
   ```

2. Send it by full name, with plain data (numbers, text, yes/no, lists, plain objects):

   ```ts
   ctx.send('wiggle.paused', { seconds });
   ```

   From `start` or a tool, use `api.messages.send(...)`.

Only your plugin may send messages under your plugin's name.

## Listen to a message

```ts
start(api) {
  api.messages.on('logic.printed', (message) => {
    showLine(message.data);
  });
},
```

You don't need to stop listening. The app does it when your plugin is switched off.

A tool window listens only while it is open. `on` gives back a function that stops listening, so hand it to React's `useEffect` as the clean-up:

```ts
useEffect(
  () =>
    api.messages.on('program.changed', () => {
      setChangeCount((count) => count + 1);
    }),
  [api],
);
```

A tool that only needs to draw again after each project change, undo included, calls `useRedrawOnProjectChange(api)` from `@rbs/plugin-api`, which does just that.

Messages arrive just after the step that sent them, not at once.

A message nobody listens to when it is sent is dropped at once, so start listening in `start`, before
the messages you want are sent.

The app sends a few messages of its own under `app`. One is `app.projectDeleted`, with `{ id }`, when a stored project is deleted for good: with Delete forever, or 30 days after it went to Recently deleted. Until then the project can come back, so keep its data. A plugin that keeps its own data for each project can let that project's data go when it hears this. Another is `app.projectReplaced`, with `{ id }`, sent each time **Replace** has put another project into the open one. The id stays the same, so a plugin that linked something to the old project by its id lets that link go.

## Message or service?

| Use a | When |
|---|---|
| service | you need an answer back, or it must work during an export |
| message | you only tell others something happened, and don't care who hears |

An export runs the program with no screen, and it calls no message listeners. If another plugin must react during an export (like the turtle pulsing on each note in a video), offer a service that it calls.

## Read another plugin's blocks

A tool that works on every block, like the Code tool, can read the blocks of every plugin that is
on. It needs no `needs` entry for that:

```ts
for (const { name, definition } of api.blocks.list()) {
  // name is the full name, like `logic.repeat`
}
```

`api.palettes.list()` gives their palettes the same way.

Each list holds only what plugins that are on add. Read a block's definition only: never
change it, and never call its `run`.

## Clean up in `stop`

If `start` opened a device, a timer or a listener from a service, let it go in `stop`. `stop` gets the same `api` as `start`, so it can reach your services again:

```ts
let stopHearing: (() => void) | undefined;

export default definePlugin({
  start(api) {
    stopHearing = api.services.get<StagePointerService>('stage.pointer').listen(hear);
  },
  stop() {
    stopHearing?.();
    stopHearing = undefined;
  },
});
```

`apps/studio/tests/plugins-load.test.ts` checks that your plugin leaves nothing behind.

## Don't

- **Don't** import anything but types from another plugin, and only from its `services.ts`.
- **Don't** reach into another plugin's memory. Ask for a service.
- **Don't** send another plugin's messages.
- **Don't** put functions or class objects in message data. Plain values only.
