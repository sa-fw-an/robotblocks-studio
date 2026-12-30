# Rules for plugins

These add to the rules in the root [AGENTS.md](../AGENTS.md). How-to pages: [handbook](../handbook/README.md).

## Shape of a plugin

- Make a new plugin with `pnpm new-plugin <name>`. Don't copy another plugin's folder.
- `plugin.ts` is plain data. No code, no imports except `import type`.
- `main.ts` lists everything the plugin adds. Each block is one file in `blocks/`, named after the block.
- `services.ts` holds only the types of the services this plugin gives. Each function gets one doc line.
- Colour values live only in `colors.ts`. Words a user sees live only in `text/`.
- The README follows [plugin-readme-template.md](../handbook/plugin-readme-template.md). Change it in the same commit as the code.

## Imports

- Import only `@rbs/plugin-api`, your own files, and allowed libraries.
- Tests may also import `@rbs/kernel` and the test helpers in `base/kernel/tests/` and `base/plugin-api/tests/`.
- From another plugin, import only types, and only from its `services.ts`: `import type { StageService } from '../stage/services';`.
- Every plugin you call must be in `needs` (or `optionalNeeds`, and then use `api.services.find`).

## Blocks

- Wait with `ctx.wait`, read time with `ctx.now()`, pick randomly with `ctx.random()`. Never `setTimeout`, `setInterval`, `Date.now()` or `Math.random()` in `blocks/`.
- A run that waits is a generator (`*run`) and calls each waiting step with `yield*`.
- Fail with `ctx.fail('code')` and words under `errors` in `text/en.json`. For a plugin that is off: `ctx.fail('needsPlugin', { plugin: 'music' })`. Don't throw.
- A released block, slot or mouth name never changes. A rename is a new name plus an upgrade step and a `version` bump.

## Words

- Every key in `text/en.json` is also in `text/es.json` and `text/ar.json`. Every other language file exists, and may be `{}`.
- Each block has `label`, `slots` (a name for every slot) and `help`.

## Tests

- Keep `apps/studio/tests/plugins-load.test.ts` passing: each plugin starts with only its needs and leaves nothing behind. It finds a new plugin by itself, so don't copy it into yours. Add a new tool's full name to its `RELEASED_TOOLS`.
- A plugin whose blocks make a sound by themselves goes in `SOUNDING_PLUGINS` in `plugins/music/sounding-starts.ts`, or its stacks have no row in the Mixer. No test checks this.
- Test a block by running a small project in the real app (`apps/studio/tests/`). See [testing.md](../handbook/testing.md).
