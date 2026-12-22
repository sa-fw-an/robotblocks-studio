# Change the base

The base (`base/`) is small on purpose. Most changes belong in a plugin.

## First, ask

Open an issue, or ask the owner, **before** you change the base. Say:

- what you need,
- why a plugin can't do it with what the base already offers,
- the smallest base change that would let a plugin do it.

## Can it be a plugin?

| You want to… | Do it in |
|---|---|
| add a block, palette, tool, setting, exporter or importer | a plugin |
| share work between plugins | a service in a plugin |
| let every plugin do a new kind of thing | the base (ask first) |
| fix a bug in the editor, engine or saving | the base |

## The layers

```text
App          base/app         windows, block editor, pickers, themes, languages, storage
Engine       base/engine      threads, run time, pause, stop, headless runs
Program      base/program     the project as data, edit steps, opening and saving files
Kernel       base/kernel      loading plugins, services, messages, settings
Plugin API   base/plugin-api  the types and helpers plugins use
```

A layer may import only layers below it. The base never imports a plugin. `pnpm lint` checks this.

## Banned words

The base knows nothing about features. Lint fails if any name, text or comment in `base/` uses one of these whole words, or their plurals:

```text
note  pitch  tempo  beat  turtle  drum  instrument  music  broadcast
```

So `noteLength` fails. `heartbeat` and `notebook` pass, because they are other words.

Write the base in general words: *thread*, *booking*, *sprite*, *value*. If you can't explain the change without a feature word, it belongs in a plugin.

## The Plugin API is a promise

Every plugin depends on `@rbs/plugin-api`. When you change it:

- Add, don't change. A new optional field is fine. Renaming or removing a field breaks plugins.
- Give every new export one short doc line saying what it is for.
- If you must break it, raise `PLUGIN_API_VERSION` and update every plugin in the same change. Ask first.

## Words and colours in the base

- Words a user sees: `base/app/text/en.json`, plus `es.json` and `ar.json`.
- Colours: only in `base/app/src/themes/` (`light.json`, `dark.json`, `high-contrast.json`). If you change a page or text colour, change it in `first-paint.css` too: the splash uses it before any code has loaded.

## Tests

Each layer has its own `tests/` folder. Test what a plugin or a user can see, not private details.

```sh
pnpm vitest run base/engine
```

A change to the base can break plugins far away. Run all of `pnpm check` before you commit.

## Don't

- **Don't** add a library. Ask first, with a written reason.
- **Don't** add an option, flag or layer that nothing uses yet.
- **Don't** put a feature in the base because it is quicker.
