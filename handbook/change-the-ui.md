# Change the UI

## Where the UI lives

| What | Where | Rules |
|---|---|---|
| A plugin's tool window, like Phrase maker | `plugins/<name>/tools/` | this page |
| A plugin's picker for its own slot type | `plugins/<name>/` | this page |
| The intro on a first visit | `plugins/intro/`, in the `intro` space | [Play an intro](#play-an-intro) |
| The app window, block editor, menus, settings | `base/app/src/` | this page, plus [change-the-base.md](change-the-base.md) |

The UI is React. Editor view state may use zustand, and only inside `base/app`.

## Add a tool window

A tool is a window a user opens from a tool block or the tools list.

1. Write a React component in `tools/wiggle-view.tsx`. It gets `api` and `toolWindow`:

   ```tsx
   import type { ToolProps } from '@rbs/plugin-api';
   import './wiggle.css';

   export function WiggleView({ api }: ToolProps) {
     return <p className="wiggle-note">{api.text.find('nothingYet')}</p>;
   }
   ```

2. List it in `main.ts`. `icon` names one of the base's icons, in `base/plugin-api/src/icons.tsx`. Pick one no
   other tool or palette uses (a test checks), or draw a new one there in the same line style:

   ```ts
   tools: [
     { name: 'view', title: 'wiggle.title', icon: 'eye', view: WiggleView, minWidth: 320, minHeight: 200 },
   ],
   ```

   The window opens as tall as your view needs, from `minHeight` up to the room in the workspace, until the user moves or
   resizes it. So let the content set its own height, and set `minHeight` to the least that is still useful.

3. To open it from a block, add a Start block with `trigger: 'tool'` and `tool: 'view'` on the `tools.tools` palette. See `plugins/status/` for a small real one.

   `toolWindow.openedFrom` is the tool block it was opened from. Each click on a tool block draws the view fresh, so reading it once when the view starts is enough. If the tool has unsaved work, the window asks before it starts again.

To keep work after the window closes, use `toolWindow`:

- `saveWork(value)` keeps a plain value in the project, for the tool block that opened the window
  (or for the tool itself, when it was opened from the tools list). `savedWork` gives it back when
  the window opens again. Check `savedWork` before you use it: it comes from a project file, so it
  may be old or broken. If the blocks inside the tool block set the tool up, keep that setup with
  the work, and start again from the block when it has changed. See
  `plugins/tempo-tool/saved-metronomes.ts`.
  Call `saveWork` only after the user changes something, never when the window opens, so looking at
  a tool never changes the project. See `plugins/arpeggio/use-arpeggio.ts`.
  Each call is an edit step, so you may call it on every click. Calls within half a second of each
  other are one undo step, so a drag is too. Undo and Redo draw an open tool again with the work of
  that moment, and closing the tool joins its steps into one: a single Undo then takes the whole
  visit back.
  When a button also writes blocks, pass its edit step: `saveWork(value, step)`. Both are then one
  undo step. See the `tools` service's `writeAgainStep` in `plugins/tools/README.md`.
- `save(value)` and `saved` keep one value for the whole tool in this browser, like a size it was
  set to. It is never kept in the project.

A tool that hears keys anywhere in its window, like letters that play, marks its outer element with `data-tool-keys` and `tabIndex={-1}`. The window then gives it the focus when it opens, so its keys work at once. See `plugins/tempo-tool/tempo-view.tsx`.

When its tool block changes, a tool keeps the work that still fits: `matchKept(before, now)` says where each row or
step stood before. A button that makes blocks applies its step with `applyAndShow(api, step)`, which also brings the new
blocks into view.

`toolWindow.setUnsavedWork(true)` marks work that nothing keeps, so closing or docking the window, or leaving the page, asks first. A tool that calls `saveWork` needs it only for work still on its way there: `useUnsavedWork(toolWindow, isRecording)` marks a recording while it runs. Another person's change to the tool's kept work then waits until the recording ends, as it draws the tool fresh. `toolWindow.close()` closes the window from the tool itself, like a **Done** button, and asks first in the same way.

A tool reaches the rest of the window through `api.tools`:

| Use | Does |
|---|---|
| `api.tools.open(name)` | opens another of your plugin's tools, or brings it to the front |
| `api.tools.showBlock(id)` | scrolls the editor to a block and makes it glow |
| `api.tools.showPalette(fullName)` | opens the side panel at a palette, like `logic.flow` |
| `api.tools.openSettings()` | opens Settings, as the gear does |
| `api.tools.play()` | starts a run exactly as the Play button does. It gives `false`, and plays nothing, when no stack starts on Play, so say why with your own words |
| `api.tools.playProject(project, { pauseAt })` | plays a project your tool made, without saving it: its edit steps go to a throwaway copy. The run pauses each time it reaches a block in `pauseAt`, and `run.paused` names that block |
| `api.tools.stop()`, `api.tools.step()`, `api.tools.resume()` | Stop, Step and Resume, as the run buttons do |
| `api.tools.canUndo()` | whether there is an edit step to take back, so a tool's own Undo can turn off |
| `api.tools.undo()` | takes back the last edit step, as the Undo button does. It gives `false` when there is nothing to undo |

To do what the window's buttons do for the user, like opening a tool, saving a file or starting a new project, use `api.actions`: `list()` gives each action's name and words, `run(name)` does one and gives `false` when its button can't be pressed now, `rename(title)` gives the open project a title, and `listOffPlugins()` gives the plugins the user can turn on.

A plugin that imports a `.css` file needs a `css-files.d.ts` with `declare module '*.css';`. Copy it from `plugins/rhythm-maker/`.

### Shared looks for a tool window

Every button, box and dropdown in a tool window is already compact and in the theme's colours: 36 px tall, 44 px on a touch screen or a phone. Build the layout from these shared classes before you write your own CSS. They live in `base/app/src/tools/tool-windows.css` and `tool-parts.css`.

| Class | Use it for |
|---|---|
| `rbs-tool-stack` | the view's parts in a column, a little apart, with room around them |
| `rbs-tool-row` | controls side by side, wrapping when the window is narrow |
| `rbs-tool-box` | a framed part, like a grid |
| `rbs-tool-main` | the one main button, like **Save**, in the accent colour |
| `rbs-tool-quiet` | a less used button with no edge, like **Report…** |
| `rbs-tool-danger` | a button with no edge that deletes, in the error colour |
| `rbs-tool-toggle` | an `aria-pressed` button that stays pressed while its part is on, like **Mute**, in a soft accent fill |
| `rbs-tool-tabs` | a box of `aria-pressed` buttons that switch screens; the chosen one is raised |
| `rbs-tool-field` | a `<label>` with its words above its box: `<label className="rbs-tool-field">Title <input /></label>` |
| `rbs-tool-form` | fields side by side while they fit, with the button lined up with the boxes |
| `rbs-tool-section` with `rbs-tool-heading` | a group of parts under a small heading |
| `rbs-tool-card` | a soft surface for one thing, like an answer |
| `rbs-tool-empty` | nothing to show yet: an `Icon`, a short line and the next button, in the middle |
| `rbs-tool-status` | the small line that says how things went; add `data-problem` when it is a problem |

```tsx
<div className="rbs-tool-stack">
  <form className="rbs-tool-form">
    <label className="rbs-tool-field">
      {api.text.find('find.words')}
      <input type="search" />
    </label>
    <button type="submit" className="rbs-tool-main">
      {api.text.find('find.go')}
    </button>
  </form>
  <p role="status" className="rbs-tool-status">{message}</p>
</div>
```

### The tool recipe

Every tool window follows one layout, the **tool recipe**, so a learner who knows one tool knows them all:

1. An action bar on top. It has exactly one main action, first, like **Play**. Other actions follow it. Less used ones go in the ⋯ menu at the end, which stays on the first row. On a phone, Undo in the bar shows only its icon.
2. The work in the middle. It fills the window and reflows when the window is narrow or docked.
3. A status line at the foot that says how things went.

Two tools are not windows, so they follow their own layout: **Ask** is a chat docked beside the blocks, with its send button under the messages, and **Planet** fills the page.

The parts come from `@rbs/plugin-api`. They take your words as props, so every word still comes from `text/`:

| Part | What it draws |
|---|---|
| `ToolActions` | the action bar: `main` (one action), `others`, and `more` for the ⋯ menu, where Escape closes and gives the focus back to its button. A button with the `play` or `stop` icon also gets Alt+Enter, from anywhere in the tool's window, and its tip says so |
| `ToolPlayActions` | the action bar of a tool that plays the program: **Play**, which is **Stop** while the program runs, and `others`. The two words are `play` and `stop` in the plugin's text |
| `ToolSlider` | a slider from 0 to 100 and its number. `onDrag` hears each move, and `onSave` comes once, when the drag ends, so one undo takes it back |
| `ToolNumberBox` | a box for a typed number. It counts on Enter or when the box is left; `read` turns the text into the number, or refuses it with `undefined` and the old one comes back |
| `ToolChoices` | a row of chips to pick one of a few choices. The chosen chip is `aria-pressed` and gets a soft accent fill |
| `ToolStatusLine` | the status line. Screen readers say each change when they are free; `isProblem` shows it in the error colour |

A tool that plays a preview of its own, outside the program, keeps it with `useToolPlayer()`. Hand `play` a function that
starts the preview and gives back its stop, like `player.play((showStep) => sound.playPreview(steps, showStep))`.
`isPlaying` turns **Play** into **Stop** at once, `step` is what sounds now, and closing the tool stops it.

Lay them out with these classes from `tool-parts.css`:

| Class | Use it for |
|---|---|
| `rbs-tool-recipe` | the whole view: bar, work and status line, filling the window |
| `rbs-tool-recipe-body` | the work. It measures its own width, so CSS inside can react with `@container` |
| `rbs-tool-split` | two parts side by side, one under the other once the work is narrower than 30rem |

```tsx
import { ToolActions, ToolStatusLine } from '@rbs/plugin-api';
import type { ToolProps } from '@rbs/plugin-api';

export function WiggleView({ api, toolWindow }: ToolProps) {
  const find = api.text.find;
  return (
    <div className="rbs-tool-recipe">
      <ToolActions
        main={{ name: 'play', label: find('play'), icon: 'play', act: () => void api.tools.play() }}
        more={{ label: find('more'), items: [{ name: 'done', label: find('done'), act: toolWindow.close }] }}
      />
      <div className="rbs-tool-recipe-body">{/* the work */}</div>
      <ToolStatusLine words={find('ready')} />
    </div>
  );
}
```

A tool may also say more about itself in `main.ts`. Each field is optional:

| Field | What it does |
|---|---|
| `description` | a full text key: the one line under the title and in the tools list |
| `group` | the full name of a tool group, like `tools.make`. A plugin adds groups with `toolGroups: [{ name, title }]`, in the order the list shows them |
| `color` | a colour name for the tool's tile |
| `opensDocked` | `true` when the tool opens docked in the side panel the first time. After that it opens where the user last put it |

Every tool window gets the same buttons from the base: minimize, maximize, dock and close, and a grip to resize it. Minimize puts the window in the tray at the bottom of the workspace, and its work stays. On a phone a tool is a full-screen sheet with only close.

## Play an intro

The first time someone opens the app, the base shows an intro, once. A plugin can play its own in the `intro`
space; the `intro` plugin does, with a 3D film. Give a piece with `intro`:

```ts
pieces: [
  {
    name: 'film',
    space: 'intro',
    order: 0,
    label: 'intro.title',
    intro: { view: IntroFilm },
  },
],
```

The view gets `IntroProps`: `api`, `isStill`, `skipButton`, `end` and `fail`.

- Show `skipButton` with your own buttons while the intro plays. Call `end()` once it has played to its end.
- With reduced motion `isStill` is true: show one still frame and a way to go on.
- If it cannot play, like a browser without 3D, call `fail()`. The base shows its own still title instead.
- Stop a button's press from reaching the intro (`stopPropagation`): any other press or key leaves it.

The base owns leaving. Skip, a key or a press fades to black quickly. After `end()` it fades to black more
slowly, then up into the next screen. The view goes once the screen is black, so free what it
holds when it goes. With no intro piece, or after `fail()`, the base shows a still title with the app's icon.

## Add a button to the toolbar

Keep the toolbar for the few things people need all the time: Ask AI, Help and Settings sit at its end. Most buttons have
a better place, close to what they work on: the stage window, the Help menu, the Add menu or the project menu, all below.

A piece with `act` and `icon` in the `toolbar.end` space gets a button from the base. Its `label` is drawn beside the
icon while the toolbar has room. With less room only Play keeps its word, then only icons show, with the words as a tip, and with even less the
button moves into More. See `plugins/ai/main.ts`.

## Add a button to the stage window

A plugin can put buttons in the stage window's header, before minimize and maximize, in the `stage.buttons` space.
They show in the window, in full screen and on a phone. Lower `order` comes first.

- A piece with `act` and `icon` gets an icon button from the base, named by `label`. Its `watchButton` can grey or hide
  the button; see Record in `plugins/export-video/main.ts`.
- A piece with `view` draws itself, like a button that opens a menu or asks first. Use the parts from
  `@rbs/plugin-api`: `IconButton`, `ChoiceMenu` and `DialogBox`.

```ts
pieces: [
  { name: 'view', space: 'stage.buttons', order: 100, label: 'stage.buttons.view', view: ViewMenu },
],
```

See `plugins/stage/clear-button.tsx` and `plugins/stage/view-menu.tsx`. The header is narrow, so an on/off choice about
how the stage looks or behaves goes in its View menu, not in a button of its own. Offer it from `start` with the
`stage.viewMenu` service; see `plugins/turtle/wrap-switch.ts`.

## Add an item to the Help menu or the Add menu

A piece in the `help.menu` space is an item of the toolbar's Help menu, before Block help. A piece in the `add.menu`
space is an item of the side panel's Add menu, after More blocks and More tools; on a phone, Add is at the foot of the Tools
tab. Put something there that adds to the project, like a picture. An item needs `label`, `icon` and `act`. Its `view`, if it has one, stays on the page, so it can draw the dialog that `act` opens:

```ts
pieces: [
  { name: 'start', space: 'help.menu', order: 0, label: 'tour.start', icon: 'compass', view: TourView, act: openTour },
],
```

See `plugins/tour/main.ts`, and `plugins/media/main.ts` for an item of Add. Give the focus back with `useFocusReturn`
as a dialog closes: it goes to the menu's button.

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

## Add an item to the project menu

The project menu opens from the project's title in the toolbar. A plugin can add an item to it, after Examples…, for a
job about the whole project. The menu closes, then `act` runs with the plugin's own `api`. List it in `main.ts`:

```ts
projectMenuItems: [
  {
    name: 'open',
    label: 'save-points.open',
    help: 'save-points.toolLine',
    icon: 'bookmark',
    act: (api) => {
      api.tools.open('list');
    },
  },
],
```

`label` is the item's name and `help` the one line under it, both full text keys. See `plugins/save-points/main.ts`. An item that can't always work gives `watchItem`
to grey or hide itself; see `plugins/planet/main.ts`.

## Add a page to the Guide

Help › Guide shows short pages for people who make projects. Any plugin can add some. List them in `main.ts`:

```ts
helpPages: [
  {
    name: 'waves',
    words: 'wiggle.waves',
    parts: [
      { words: 'wiggle.waves.first', isSteps: true, example: { name: 'wiggle.double' } },
    ],
  },
],
```

- `words` is a full text key. A page has `title` and `about` under it, and a part has `title` and `text`.
- Each line of a `text` is a paragraph, or a numbered step with `isSteps`.
- Never type the name of a button or a block. Write its full text key in braces, like `{window.play}` or
  `{logic.repeat.label}`, and the page shows the words the app shows, in every language.
- `example` is a small stack, written like a template. The reader can drag it out or tap it. While the palettes hide
  one of its blocks, it is only a picture, with a line on how to get the blocks.

The app's own pages are in `plugins/guide/`.

## Say what happens to people's data

Help › About has a Privacy page. A plugin that keeps, sends or records something about a person says so there. Give
its text key in `main.ts`, like `privacy: 'wiggle.privacy'`. Each line of the text is a paragraph under the plugin's
title. A plugin whose server feature is off is left out.

Write only what the code does, in plain words, in `en`, `es` and `ar`, and change it when the code changes. Anyone can
run a server, so don't name a company.

## Add a keyboard shortcut

A plugin can give an Alt shortcut, like Alt+E. List it in `main.ts`:

```ts
shortcuts: [
  {
    name: 'clear',
    keys: 'Alt+E',
    text: 'wiggle.shortcuts.clear',
    run: (api) => {
      askToClear(api);
    },
  },
],
```

- `keys` is Alt and one letter or digit, with Shift if you want it: `Alt+E` or `Alt+Shift+2`. The key is found by where it sits on the keyboard, so it works with any layout, and on a Mac, where Alt changes the letter typed.
- `text` is a full text key with `keys` (the keys as Help shows them) and `action` (what it does) under it. Help › Keyboard shortcuts lists it after the app's own keys.
- Instead of `run`, a shortcut can name one of the plugin's exporters, like `exporter: 'svg'`. Pressing it then saves the file as the project menu's Export… does.
- It does nothing while the user types in a text box.
- The base's own keys always win, and so does the plugin loaded first. A test in `apps/studio/tests/plugin-shortcuts.test.ts` fails if a shortcut clashes or is written another way.
- Something that can't be undone asks first. See `plugins/stage/clear-question.ts`.

## Words

Every word on screen comes from `text/`. In a plugin, use `api.text.find('key')` with a key from your `text/en.json`. Add it to `es.json` and `ar.json` too.

Never write words a user sees in a `.ts` or `.tsx` file.

To add a language, like Dutch (`nl`):

1. Add its code and its own name to `base/app/text/languages.json`.
2. Add `nl.json` to `base/app/text/`, with at least `languageName` and `direction` (`ltr` or `rtl`) under `window`. Add one to `apps/studio/src/presets/text/` and to every plugin's `text/` folder too: those may be `{}`. A missing key shows in English.
3. Add a line for it to `WORD_LOADERS` in `base/app/src/window/languages.ts`.
4. Run `pnpm test`. It fails while a file or the line is missing.

## Colours, sizes and motion

Use the theme's CSS variables. Never write a colour value like `#FFAA00` or `rgb(…)` in CSS or code. Lint stops it in code; review stops it in CSS.

| Use | Variables |
|---|---|
| backgrounds | `--ui-bg`, `--ui-panel` |
| text | `--ui-text`, `--ui-muted`, `--ui-textOnColor`, and `--ui-disabled` for a button or box that is off |
| people who edit together | `--ui-person-0` to `--ui-person-7`, with `--ui-textOnColor` for words on them |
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
- A list that can grow long reads and draws each card's picture only as the card comes near the view: put `place` from `useSeen()`, from `@rbs/plugin-api`, as the `ref` of the picture's box, and give the box its size before the picture is there.
- To change a shared look, like a dialog's buttons, write a rule with one more class than the shared one. Two rules of the same strength are settled by which stylesheet loads last, and that can change.
- Never count children inside `:has()`, like `:has(> :nth-child(3))`. The browser then checks every block again after each edit. Put the count in a class or a `data-` attribute instead.
- Say how long ago something happened with `sayTimeAgo` from `@rbs/plugin-api`. It uses your own words where a browser has none for the language.
- Copy the look of an existing tool before you invent one.

## Everyone must be able to use it

- Every control works with the keyboard, in a sensible order.
- Every button and input has a name a screen reader can say. Icons alone need an `aria-label` from `text/`.
- Focus is always visible. Use `--ui-focus`.
- A text box whose Enter does something spreads `useEnterKeys(onEnter)` from `@rbs/plugin-api` on itself. Then the Enter that finishes a Japanese or Chinese word does not count.
- A menu you draw yourself moves its focus with `moveMenuFocus(event)` from `@rbs/plugin-api`, in its `onKeyDown`. Then the arrows, Home and End work as in every other menu.
- Something that changes without a click, like a result, is said out loud with `api.announce('key')`. Its words can name values too: `api.announce('key', 'polite', { name })`.
- Right-to-left languages (Arabic, Hebrew, Urdu) flip the layout. Use `margin-inline-start`, not `margin-left`. A piano, a staff and a grid over time stay left to right, as musicians read them: put `dir="ltr"` on them.
- Touch targets are big enough for a finger on a phone.

The e2e accessibility test (`apps/studio/e2e/accessibility.test.ts`) checks pages with axe.

## Dialogs and notices

- A dialog: use `DialogBox` from `@rbs/plugin-api`. `closeWords` gives it an X beside the title.
- `DialogBox` blocks everything behind it until it is answered, all but Stop: a program can still be stopped while a question waits. An element that must go on working carries `data-works-behind-dialog`.
- In the base, Settings and every `WindowDialog` (About, Keyboard shortcuts, My Projects, Examples, Guide) block the window behind them: no presses, scrolling, Tab or shortcuts until they close. A new one gets this from `WindowCover` (`base/app/src/window/WindowCover.tsx`).
- Tool windows never block: people use them beside the blocks.
- A short notice: `api.notify('key')`. Its words may name values, like `{name}`: give them in `values`.
- A notice that asks something, with an `action` button: give it `until`, an `AbortSignal`. It then stays until it is closed, answered, or the signal aborts, like when the person who asked has gone.

## Test it

- Test what a user sees with React Testing Library: render the view, press a button, check the text. See `plugins/status/tests/status-view.test.tsx`.
- An e2e test in `apps/studio/e2e/` for anything that needs a real browser.

## Addresses

Each main screen has an address, so Back, Forward, reload and bookmarks work.

| Screen | Address |
|---|---|
| Home | `#home` |
| Examples, over Home | `#examples` |
| A project | `#project/<id>` |
| Planet, a plugin's page | `#planet` |
| A playlist on Planet | `?playlist=<id>#planet` |

- The base's addresses are read and written only in `base/app/src/window/app-address.ts`. `use-app-address.ts` beside it follows Back and Forward.
- To add a screen, add it to `AddressScreen`, `readAddress` and `hashOf`, then show it in `AppWindow.tsx`.
- The base leaves an address it doesn't know alone and shows the blocks under it, so a plugin's full page can keep its own. See `plugins/planet/planet-address.ts`.
- Give an address only to something that fills the window. Settings, dialogs and tool windows have none, or Back would take many presses.
- Back closes the newest open dialog and changes nothing behind it. `DialogBox` and the base's dialogs do this themselves; a dialog you draw another way calls `useCloseOnBack` from `@rbs/plugin-api`.
- A project's address works only in the browser that keeps the project. Sharing goes through Planet.
