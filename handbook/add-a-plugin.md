# Add a plugin

This page builds a small plugin called `wiggle` with one palette and one block. Swap in your own name.

## 1. Make the folder

```sh
pnpm new-plugin wiggle
```

This copies a starter into `plugins/wiggle/` and runs `pnpm install`. You get:

```text
plugins/wiggle/
  plugin.ts          the label: name, version, needs
  main.ts            the contents: empty for now
  package.json
  tsconfig.json
  README.md
  text/en.json       the English words
  text/*.json        one words file for each other language
```

Use lowercase letters, numbers and dashes. Don't use a name the base already uses (`run`, `time`, `program`, `app`, `settings`, `plugins`, `network`).

## 2. Fill in the label

`plugin.ts` is plain data. No code, no imports except the type.

```ts
import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'wiggle',
  version: 1,
  api: 2,
  title: 'wiggle.title',
  description: 'wiggle.description',
  icon: 'puzzle',
  needs: [],
  group: 'blocks',
} satisfies PluginInfo;
```

- `needs`: plugins that must be on first, like `['stage']` if you draw.
- `optionalNeeds`: plugins you use only if they are on.
- `linkNames`: the names in a page address whose links your plugin opens, like `['id']` for `?id=rain-song`. A visit by such a link turns your plugin on.
- `group`: the heading Settings › Blocks and tools lists the plugin under: `blocks` if it adds palettes, `tools` if it adds tool windows, `files` if it saves or opens files, or `app` for the app itself, like the intro. With none it goes under Other.
- `version`: starts at 1. It goes up only when your saved data changes shape (see [add-a-block.md](add-a-block.md#released-names)).

## 3. Add a palette colour

Create `colors.ts`. This is the only file in your plugin that may hold a colour value.

```ts
import type { ColorDefaults } from '@rbs/plugin-api';

export default {
  wiggle: '#7FB77E',
} satisfies ColorDefaults;
```

The themes set the colour people see. Add your colour's full name, `wiggle.wiggle`, to `light.json`, `dark.json` and `high-contrast.json` in `base/app/src/themes/`: under `blocks` in all three, and under `softBlocks` in Light and Dark. Copy the shape of the entry above yours. A test fails while one is missing from `blocks`.

## 4. Add a block

Create `blocks/double.ts`. One block per file. The steps are in [add-a-block.md](add-a-block.md).

```ts
import { defineBlock } from '@rbs/plugin-api';

export default defineBlock({
  name: 'double',
  palette: 'wiggle',
  shape: 'value',
  gives: 'number',
  slots: { value: { type: 'number', default: 2 } },
  run: (_ctx, { value }) => value * 2,
});
```

## 5. List it in `main.ts`

```ts
import { definePlugin } from '@rbs/plugin-api';
import doubleBlock from './blocks/double';
import colors from './colors';

export default definePlugin({
  blocks: [doubleBlock],
  palettes: [{ name: 'wiggle', color: 'wiggle', icon: 'duplicate', area: 'number' }],
  colors,
});
```

`icon` names one of the base's icons, in `base/plugin-api/src/icons.tsx`. Pick one no other palette or tool uses, or draw a new one there: a test checks that each has its own.

`area` is the part of the Statistics tool's skills chart your blocks count for: `rhythm`, `pitch`, `tone`, `mouse` (graphics), `pen`, `number`, `flow`, `action`, `sensors`, `media` or `mice` (ensemble). Write `none` if they fit no area. A test checks that every palette says one.

The app finds every `plugins/*/plugin.ts` by itself. Only the Studio preset names every plugin, so add yours to `plugins` in `presets/studio.json`. A test checks this too.

## 6. Add the words

Every word a user sees lives in `text/`. Edit `text/en.json`:

```json
{
  "title": "Wiggle",
  "description": "Small blocks to try out.",
  "palettes": { "wiggle": "Wiggle" },
  "double": {
    "label": "double",
    "slots": { "value": "value" },
    "help": "Gives back the number times 2.",
    "searchWords": "twice, times two"
  }
}
```

`pnpm new-plugin` already made a words file for every other language. A test checks them:

- `es.json` and `ar.json` must have **every** key `en.json` has. They start as English copies: add each new key, and translate them.
- At least one block in each palette has `searchWords`, in English, Spanish and Arabic.
- Every other language starts as `{}` and falls back to English. Add translations if you can.
- Keep each `{mark}` in a translation exactly as it is in English.

## 7. Test it

```sh
pnpm vitest run plugins/wiggle apps/studio/tests/plugin-
```

The tests named `plugin-…` in `apps/studio/tests/` check every plugin, yours too, like the label in `plugin-labels.test.ts`, and the blocks and their words in `plugin-blocks.test.ts`.

Then add a test that runs your block in the real app. See [testing.md](testing.md#run-a-block-in-the-real-app).

The server's AI tools know every block from two saved files. Write them again after you add or change a block, or a test in `server/tests/` fails:

```sh
pnpm --filter @rbs/server knowledge
```

If a test can't see files you just added, clear the test cache once:

```sh
pnpm vitest --clearCache
```

## 8. Write the README

Fill in `README.md` using [plugin-readme-template.md](plugin-readme-template.md). Keep it under 150 lines.

## 9. Check everything

```sh
pnpm format
pnpm check
```

## 10. Try it in the app

```sh
pnpm build
pnpm --filter @rbs/studio preview
```

Open the app, open **Settings**, choose **Blocks and tools**, and switch on your plugin. Your palette shows in the side panel.

## Optional: put it in another preset

A preset turns a set of plugins on together. Studio has every plugin. To add yours to Starter, Music or Art too, put its name in that file in `presets/`. Ask first: presets decide what new users see.

## Done when

- [ ] `pnpm check` passes.
- [ ] The plugin starts and stops with only its `needs` (`apps/studio/tests/plugins-load.test.ts` checks every plugin).
- [ ] Every block has words in `en.json`, `es.json` and `ar.json`.
- [ ] The plugin is in `presets/studio.json`, and its colours are in the three theme files.
- [ ] The README lists blocks, needs, services and messages.
