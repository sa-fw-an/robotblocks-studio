# Change the UI

## Where the UI lives

| What | Where | Rules |
|---|---|---|
| A plugin's tool window, like Phrase Maker | `plugins/<name>/tools/` | this page |
| A plugin's picker for its own slot type | `plugins/<name>/` | this page |
| The app window, block editor, menus, settings | `base/app/src/` | this page, plus [change-the-base.md](change-the-base.md) |

The UI is React. Editor view state may use zustand, and only inside `base/app`.

## Add a tool window

A tool is a window a user opens from a tool block or the Tools menu.

1. Write a React component in `tools/wiggle-view.tsx`. It gets `api` and `toolWindow`:

   ```tsx
   import type { ToolProps } from '@rbs/plugin-api';
   import './wiggle.css';

   export function WiggleView({ api }: ToolProps) {
     return <p className="wiggle-note">{api.text.find('nothingYet')}</p>;
   }
   ```

2. List it in `main.ts`:

   ```ts
   tools: [
     { name: 'view', title: 'wiggle.title', icon: 'table', view: WiggleView, minWidth: 320, minHeight: 200 },
   ],
   ```

3. To open it from a block, add a Start block with `trigger: 'tool'` and `tool: 'view'` on the `tools.tools` palette. See `plugins/status/` for a small real one.

   `toolWindow.openedFrom` is the tool block it was opened from. Each click on a tool block draws the view fresh, so reading it once when the view starts is enough. If the tool has unsaved work, the window asks before it starts again.

To keep work in this browser after the window closes, use `toolWindow`:

- `saveWork(value)` keeps a plain value for the tool block that opened the window, in this
  project. `savedWork` gives it back when the window opens again from that block. The newest 20
  are kept. Check `savedWork` before you use it: it may be old or broken. See
  `plugins/arpeggio/saved-marks.ts`.
  Call `saveWork` only after the user changes something, never when the window opens, so
  opening many tool blocks can't push out real work. See `plugins/arpeggio/use-arpeggio.ts`.
  You may call it on every click: the window writes the newest work at most once a second, and
  at once when it closes or the page hides.
- `save(value)` and `saved` keep one value for the whole tool, like a size it was set to.

Neither is ever kept in the project.

`toolWindow.setUnsavedWork(true)` marks work not yet written as blocks, so closing the window asks first. `toolWindow.close()` closes the window from the tool itself, like a **Done** button, and asks first in the same way.

A tool reaches the rest of the window through `api.tools`:

| Use | Does |
|---|---|
| `api.tools.open(name)` | opens another of your plugin's tools, or brings it to the front |
| `api.tools.showBlock(id)` | scrolls the editor to a block and makes it glow |
| `api.tools.play()` | starts a run exactly as the Play button does. It gives `false`, and plays nothing, when no stack starts on Play, so say why with your own words |

A plugin that imports a `.css` file needs a `css-files.d.ts` with `declare module '*.css';`. Copy it from `plugins/rhythm-maker/`.

## Add an item to a block's menu

A plugin can add an item to the menu that opens on one kind of block, even another plugin's block. Choosing the item makes one edit step, so undo takes it back. The plugin never changes the project itself: `act` gives back the step, and the app applies it.

List it in `main.ts`:

```ts
blockMenuItems: [
  {
    name: 'hide',
    block: 'logic.start',
    label: 'wiggle.menu.hide',
    icon: 'hide',
    // Optional: the item shows a tick while this is true.
    isTicked: (project, block) => isHidden(project, block),
    act: (project, block) => makeHideStep(project, block),
  },
],
```

`label` is a full text key. `icon` names one of the base's icons. See `plugins/music/stack-sound.ts` for a real one.

## Words

Every word on screen comes from `text/`. In a plugin, use `api.text.find('key')` with a key from your `text/en.json`. Add it to `es.json` and `ar.json` too.

Never write words a user sees in a `.ts` or `.tsx` file.

## Colours, sizes and motion

Use the theme's CSS variables. Never write a colour value like `#FFAA00` or `rgb(…)` in CSS or code. Lint stops it in code; review stops it in CSS.

| Use | Variables |
|---|---|
| backgrounds | `--ui-bg`, `--ui-panel` |
| text | `--ui-text`, `--ui-muted`, `--ui-textOnColor` |
| lines | `--ui-border`, `--rbs-border-strong` |
| states | `--ui-accent`, `--ui-focus`, `--ui-error`, `--ui-warning`, `--ui-success` |
| corners | `--rbs-radius-control`, `--rbs-radius-panel`, `--rbs-radius-badge` |
| spacing and type | `--rbs-gap`, `--rbs-font` |
| motion | `--rbs-motion-fast`, `--rbs-motion-normal`, `--rbs-motion-calm`, `--rbs-ease-out`, `--rbs-ease-in` |

```css
.wiggle-note {
  color: var(--ui-muted);
  border-radius: var(--rbs-radius-control);
  transition: opacity var(--rbs-motion-normal) var(--rbs-ease-out);
}
```

A block's colour comes from its palette's colour name. Its default lives in your plugin's `colors.ts`.

## Look and feel

- Calm, short motion. Things fade and slide a little. Nothing bounces or spins.
- Use the radius variables. No pill-shaped buttons.
- When a screen asks to reduce motion, show the change without movement.
- Copy the look of an existing tool before you invent one.

## Everyone must be able to use it

- Every control works with the keyboard, in a sensible order.
- Every button and input has a name a screen reader can say. Icons alone need an `aria-label` from `text/`.
- Focus is always visible. Use `--ui-focus`.
- A text box whose Enter does something spreads `useEnterKeys(onEnter)` from `@rbs/plugin-api` on itself. Then the Enter that finishes a Japanese or Chinese word does not count.
- Something that changes without a click, like a result, is said out loud with `api.announce('key')`.
- Right-to-left languages (Arabic, Hebrew, Urdu) flip the layout. Use `margin-inline-start`, not `margin-left`.
- Touch targets are big enough for a finger on a phone.

The e2e accessibility test (`apps/studio/e2e/accessibility.test.ts`) checks pages with axe.

## Dialogs and notices

- A dialog: use `DialogBox` from `@rbs/plugin-api`.
- A short notice: `api.notify('key')`.

## Test it

- Test what a user sees with React Testing Library: render the view, press a button, check the text. See `plugins/status/tests/status-view.test.tsx`.
- An e2e test in `apps/studio/e2e/` for anything that needs a real browser.
