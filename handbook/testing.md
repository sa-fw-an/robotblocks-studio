# Testing

Every change comes with a test that fails without it.

## Which test?

| You changed | Write | Where |
|---|---|---|
| a plain function | a unit test | `plugins/<name>/tests/` or `base/<layer>/tests/` |
| a block | a run in the real app | `apps/studio/tests/` |
| a tool window or picker | a React test | `plugins/<name>/tests/*.test.tsx` |
| something only a real browser shows (sound, drawing, touch, layout) | an e2e test | `apps/studio/e2e/` |

## Run tests

```sh
pnpm vitest run plugins/wiggle            # one folder, while you work
pnpm vitest run apps/studio/tests/wiggle  # one file
pnpm test:changed                         # tests touched by your changes
pnpm check                                # everything, before you commit
```

Before a push, a git hook runs the type check and the tests touched by your changes. CI runs every unit test.

Plain test files share a process, so they finish sooner. A file that draws a page (`@vitest-environment happy-dom`) or uses `vi.mock` gets a process of its own (`vitest.config.ts`). In a plain test, undo what you change outside it, like a value on `process.env`.

If a test can't see files you just added, clear the cache once: `pnpm vitest --clearCache`.

## Write a good test

- One idea per test: set up, do one thing, check.
- Name it as a sentence: `'repeat runs its mouth 4 times'`.
- Check what a user or another plugin can see, not private details.

```ts
test('repeat 0 never runs its mouth', () => {
  const world = makeFakeWorld();

  runBlock(repeat, world, { times: 0 });

  expect(world.mouthRuns).toEqual([]);
});
```

## Test a plain function

Keep the real work of a block in a plain function in its own file. Test that function directly. It needs no fake `ctx`.

```ts
test('wrapIntoRange keeps 370 degrees as 10', () => {
  expect(wrapIntoRange(370, 0, 360)).toBe(10);
});
```

## Run a block in the real app

This is the best test for a block: the real plugins, the real engine, no screen.

1. Save a small project as `apps/studio/tests/projects/wiggle.json`:

   ```json
   {
     "format": 1,
     "id": "p_wiggle",
     "title": "Wiggle",
     "created": "2026-01-01T00:00:00Z",
     "modified": "2026-01-01T00:00:00Z",
     "app": "0.8.7",
     "plugins": [{ "name": "logic", "version": 1 }, { "name": "wiggle", "version": 1 }],
     "settings": {},
     "pluginData": {},
     "assets": [],
     "stacks": [{ "top": "s1", "x": 20, "y": 20 }],
     "blocks": {
       "s1": { "name": "logic.start", "inside": { "do": "a1" } },
       "a1": { "name": "logic.print", "slots": { "value": { "block": "a2" } } },
       "a2": { "name": "wiggle.double", "slots": { "value": 21 } }
     }
   }
   ```

   A value block plugged into a slot is written `{ "block": "a2" }`.

2. Write `apps/studio/tests/wiggle.test.ts`:

   ```ts
   import { runHeadless } from '@rbs/engine';
   import { expect, test } from 'vitest';
   import { openProject, printedLines, readTestFile, startTestBase } from './test-base';

   test('a start stack prints double 21 as 42', async () => {
     const base = await startTestBase(['logic', 'wiggle']);
     openProject(base, readTestFile('projects/wiggle.json'));

     const result = await runHeadless(base.runParts, { seed: 1 });

     expect(result.errors).toEqual([]);
     expect(printedLines(result.messages)).toEqual(['42']);
   });
   ```

To check a block fails kindly:

```ts
expect(result.errors).toMatchObject([{ data: { code: 'tooLong' } }]);
```

`startTestBase` takes the plugins to switch on. Sound is quiet in these tests.

## Test a block with a fake `ctx`

Sometimes you need to test a block alone. Spread `makeCtxStandIns()` from `@rbs/kernel` and fill in only the parts of `ctx` your blocks use, as `plugins/stage/tests/fake-ctx.ts` does. The rest throw, so a test fails loudly if a block uses something new. `makeApiStandIns()` and `makeToolWindowStandIn()` do the same for an `api` and a tool window.

`base/kernel/tests/run-block.ts` has `runBlockToEnd(block, ctx, slots)`, which runs one block as the engine would, and `FakeFailure`, for your fake `ctx.fail` to throw.

## Start one plugin alone

Add `"@rbs/kernel": "workspace:*"` to your plugin's `devDependencies` and run `pnpm install`.

A plugin's tests may not import another plugin, so a stand-in takes the place of each one yours needs. The helpers are in `base/kernel/tests/test-plugins.ts`:

- `makePlugin('logic')` is an empty plugin. Give it `contents` when your plugin needs its palette or blocks.
- `makeServicePlugin('sound', { sound })` is a plugin that only gives services.
- `startWithBase([yours, ...standIns], ['wiggle'], makeBaseStandIns())` starts them. The base parts throw when used, so swap in your own for the ones your plugin uses.

For a test project, spread `EMPTY_PROJECT` from `base/plugin-api/tests/empty-project.ts` and add your blocks. For English words, use `makeFindWords` from `base/kernel/tests/find-words.ts`.

`plugins/import-abc/tests/loads.test.ts` is a short example.

Don't test that your plugin starts and stops: `apps/studio/tests/plugins-load.test.ts` does it for every plugin.

## Keep the tests few

- Look for a test that already checks it before you write one (`rg`).
- For the same check on many things, like every language, write one test for each big thing. Let it list everything it finds wrong, with its name.
- Work out a slow result once, and check all of it in one test.

## Golden traces

Some tests compare a run with a saved `.trace` file in `apps/studio/tests/`. If your change alters one on purpose, update the file and say **why** in the commit message. Never update one just to make a test pass.

## e2e tests

e2e tests open the built app in Google Chrome with Playwright: a desktop window, plus a touch phone for the `touch-` tests. CI doesn't run them. Run them before each release, and after a change to touch, layout or sound. You need Google Chrome installed. Build first, with `build:e2e`: it gives the app a server address where nothing listens, so each test can stand in for the server (`server-page.ts`):

```sh
pnpm build:e2e
pnpm test:e2e                                       # all of them
pnpm test:e2e:changed                               # only test files your changes touch
pnpm exec playwright test apps/studio/e2e/my.test.ts  # one file
```

Use the helpers in `apps/studio/e2e/app-page.ts` (`openApp`, `pickPreset`) and `apps/studio/e2e/open-project-page.ts` (`openExample`). Each `*-page.ts` file there holds the helpers for one part of the app. Find things by role and name, the way a screen reader does:

```ts
await page.getByRole('button', { name: 'Play' }).click();
```

## Measure the AI

An AI answers differently each time, so no unit test can say whether a prompt got better. `pnpm --filter @rbs/studio ask-check` asks it 100 real things and scores what happened to the project. It needs a key and the internet, so you run it by hand, before and after a change to the prompts or the model: see [its README](../apps/studio/ask-check/README.md).

## Don't

- **Don't** weaken or delete a test to make it pass.
- **Don't** wait with fixed sleeps in tests. Use the test clock, or wait for what you expect to see.
- **Don't** test private details that can change without a user noticing.
