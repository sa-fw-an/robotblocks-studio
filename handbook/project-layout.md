# Project layout

## Folders

| Folder | What is in it |
|---|---|
| `base/` | The small core of the app. It knows nothing about music or drawing. |
| `plugins/` | Every feature: one folder per plugin, like `plugins/turtle`. |
| `apps/studio/` | The app itself: it starts the base, loads the plugins and builds the web page. |
| `presets/` | Ready-made sets of plugins, like Music or Art. Plain JSON. |
| `scripts/` | Repo tools: the lint checks and `pnpm new-plugin`. |
| `server/` | The optional local server for plugins that need one. Node with Express and a few other libraries: asking an AI, sharing projects on Planet, and editing one project together in a live room. See its [README](../server/README.md). |

## The base: five layers

```text
App          windows, block editor, pickers, themes, languages, storage
Engine       runs a program: threads, time, pause, stop
Program      holds the project as plain data and changes it with edit steps
Kernel       loads plugins, keeps services, messages and settings
Plugin API   the types and small helpers every plugin uses
```

Each layer may import only the layers below it. A plugin may import only the **Plugin API** (`@rbs/plugin-api`). Lint checks both.

Each layer has a README: [plugin-api](../base/plugin-api/README.md), [kernel](../base/kernel/README.md), [program](../base/program/README.md), [engine](../base/engine/README.md), [app](../base/app/README.md).

## A plugin

A plugin is one folder that adds one feature. The two files every plugin has:

| File | What it holds |
|---|---|
| `plugin.ts` | The label: name, version, what it needs. Plain data. The app reads it even when the plugin is off. |
| `main.ts` | The contents: blocks, palettes, settings, tools, and a `start` function. Loaded only when the plugin is on. |

The app finds every plugin by itself. The one list that names them all is the Studio preset, `presets/studio.json`.

## How plugins talk

Plugins never import each other's code. They talk in two ways:

| Way | Means | Example |
|---|---|---|
| **Service** | "Do this for me." One plugin shares functions; others call them. | turtle calls `stage.draw(at, drawing)` to draw a line |
| **Message** | "This happened." One plugin sends; anyone may listen. | logic sends `logic.printed` |

The only thing a plugin may import from another plugin is the **type** of its services, from that plugin's `services.ts`:

```ts
import type { StageService } from '../stage/services';
```

## How a block reaches the base

| Object | Who gets it | What it is for |
|---|---|---|
| `api` | a plugin's `start` and its run hooks | services, messages, settings, the project, the engine |
| `ctx` | a block's `run` | wait, read slots, run mouths, memory, services, errors |

## How the project changes

The project is plain data. Nothing writes to it directly. Every change is an **edit step**, a list of small changes (`addBlock`, `setSlot`, `moveStack`…), so every change can be undone.

```ts
api.program.apply({
  label: 'wiggle.steps.shorten',
  source: 'tool',
  changes: [{ kind: 'setSlot', id, slot: 'steps', before: 100, after: 50 }],
  focus: [id],
});
```

A step is all or nothing. It is refused if it breaks a rule, for example a slot value of the wrong kind (words in a number slot), so the next open never has to reset it.

## Time

A program runs on **run time**: seconds counted by the engine, not by the page. Blocks wait with `ctx.wait(seconds)`. They never use `setTimeout`, `setInterval` or `Date.now()`. That way Pause, Step and export all stay in step with the sound.
