# Rules for the studio app

These add to the rules in the root [AGENTS.md](../../AGENTS.md). How-to pages: [handbook](../../handbook/README.md).

## What lives here

`apps/studio` is the **entry**: the small piece that creates every base layer, loads the plugins and builds the web page.

| Path | What |
|---|---|
| `index.html`, `src/splash.css` | the page, and the logo and name it shows until the app has loaded |
| `src/start-base.ts` | creates the Kernel, Program and Engine and wires them together |
| `src/catalog.ts` | finds every `plugins/*/plugin.ts` by itself |
| `src/app/` | starts the App layer: settings, languages, the plugin set |
| `src/presets/` | the preset cards shown on first run |
| `player.html`, `src/player/` | the play-only page that the Web page export saves |
| `checks/` | the build's own checks, like the page's security rules |
| `examples/` | the example projects, as plain project JSON, listed in `examples/examples.json` with their group |
| `examples/pictures/` | the picture on each example's card, drawn by `pnpm --filter @rbs/studio example-pictures`. Run it again with the file's name when you add or change an example, and `pnpm --filter @rbs/server knowledge` too, or a test fails |
| `example-pictures/` | the script that draws them: it runs each example in a browser |
| `ask-check/` | a command that asks the AI 100 real things and scores what happened, run by hand: see [its README](ask-check/README.md) |
| `sw/` | the offline service worker |
| `tests/` | whole-app tests: real plugins, real engine, no screen |
| `e2e/` | Playwright tests in a real browser |

## Rules

- No feature code here. A feature is a plugin. This folder only wires things together.
- Don't add a plugin to any list here. The catalog finds it. (`presets/studio.json`, outside this folder, does name every plugin.)
- Example projects are data. Never run or eval anything from them.
- vite-plugin-pwa and its Workbox parts may be used only here.
- The wake-up timer (`src/wake-up-timer.ts`) wakes the engine. It never decides when a block runs.

## Tests

- Test a block by running a small project: `tests/projects/*.json` with `startTestBase` from `tests/test-base.ts`. See [testing.md](../../handbook/testing.md#run-a-block-in-the-real-app).
- A `.trace` file is a saved golden run. If you change one on purpose, say why in the commit message.
- e2e tests need a build first (`pnpm build:e2e`). They run before each release, not in CI.
