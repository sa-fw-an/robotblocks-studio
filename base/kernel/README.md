# Kernel (`@rbs/kernel`)

Loads plugins and keeps what they add: blocks, palettes, services, messages and settings.

It may import only the Plugin API.

## What it does

1. Reads every plugin's label (`plugin.ts`).
2. Works out the load order: every plugin after the plugins it needs.
3. Loads each chosen plugin's `main.ts`, adds its contents to the registry, and calls its `start(api)`.
4. Works out what goes with a change: turning a plugin on also turns on what it needs, and turning one off also turns off what needs it.
5. Stops plugins cleanly.

## Main files

| File | What it does |
|---|---|
| `start-plugins.ts` | loads a set of plugins and starts them |
| `load-order.ts` | sorts plugins so each starts after its needs |
| `registry.ts` | the lists of everything the plugins that are on have added |
| `make-api.ts` | makes the `api` object for one plugin |
| `message-bus.ts` | carries messages from senders to listeners |
| `plugin-toggles.ts` | which plugins turn on or off together |
| `presets.ts` | reads presets: which plugins, blocks and settings |
| `base-stand-ins.ts` | stand-ins for the other layers, for tests |

## Tests

`tests/test-plugins.ts` starts plugins with stand-ins for the base. A plugin's `loads.test.ts` uses it to start that plugin alone.

For a test that needs no Kernel at all, `makeApiStandIns()`, `makeCtxStandIns()` and `makeToolWindowStandIn()` give a whole `api`, block `ctx` or tool window. Spread one and swap only the parts the test uses: `{ ...makeCtxStandIns(), now: () => 2 }`. Every other part throws when used, except that the tool window does nothing.
