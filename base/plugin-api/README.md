# Plugin API (`@rbs/plugin-api`)

The bottom layer. The types and small helpers every plugin uses. It is the only part of the base a plugin may import.

It imports nothing from the other layers.

## Main files

| File | What it defines |
|---|---|
| `define-plugin.ts` | `definePlugin` and `PluginContents`: everything a plugin's `main.ts` may add |
| `plugin-info.ts` | `PluginInfo`, the label in `plugin.ts`, and `PLUGIN_API_VERSION` |
| `blocks.ts` | `defineBlock` and the six block shapes |
| `slots.ts` | slot definitions, slot types and the values a block's `run` gets |
| `ctx.ts` | `BlockCtx`, the object a block's `run` gets |
| `api.ts` | `PluginApi`, the object a plugin's `start` gets |
| `services.ts`, `messages.ts` | how plugins share services and send messages |
| `server.ts` | `ServerApi`: where the shared server is, for plugins that call it |
| `memory.ts` | thread memory and shared memory for a run |
| `project.ts`, `edit-steps.ts` | the project's data shape, and the edit steps that change it |
| `project-links.ts` | `listChain` and `findParentLink`: read how a project's blocks hang together |
| `run-hooks.ts` | functions the engine calls at moments of a run |
| `tools.ts`, `pickers.ts`, `settings.ts`, `exporters.ts`, `files.ts` | what a plugin can add to the app |
| `pieces.ts` | buttons, panels and status items a plugin puts in the window; a toolbar button can be ready, greyed with a reason, or hidden (`watchButton`) |
| `block-menu-items.ts` | items a plugin adds to a block's menu |
| `name-key.ts` | `nameKey`, the rule for when two names in name slots match |

## Rules

- Every public export has one short doc line saying what it is for.
- Add, don't change: renaming or removing a field breaks plugins.
- A breaking change raises `PLUGIN_API_VERSION`. Ask the owner first.

How to use it: [add-a-plugin.md](../../handbook/add-a-plugin.md), [add-a-block.md](../../handbook/add-a-block.md).
