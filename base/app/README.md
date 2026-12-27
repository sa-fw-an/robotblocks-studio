# App (`@rbs/app`)

The top layer of the base: everything on screen that isn't a plugin's own tool.

It may import every layer below it.

## Folders

| Folder | What it holds |
|---|---|
| `src/window/` | the main window: toolbar, run buttons, rail and side panel, stage window, tray, project menu, Settings, dialogs and addresses |
| `src/start/` | the intro and Home |
| `src/editor/` | the block editor: workspace, palettes, drag and drop, selection and its bar, trash, and the block and workspace menus (with Play from here, Loop this part and the items plugins add to a block's menu) |
| `src/pickers/` | the base's slot pickers: number pad, fraction wheel, lists, names and files |
| `src/tools/` | tool windows that plugins open |
| `src/plugins-screen/` | Settings' Blocks and tools page, and the preset picker on a first visit |
| `src/themes/` | the light, dark and high-contrast themes; the only place for colour values |
| `src/storage/` | saving projects and settings in the browser, My Projects and Recently deleted |
| `src/access/` | screen-reader announcements, and moving through blocks with the keyboard |
| `src/export/` | making and downloading an export, and the picture of the blocks |
| `src/notifications/` | short notices |
| `text/` | the base's words, one file per language |

## Rules

- Words a user sees come from `text/`. Colours come from `src/themes/`.
- Editor view state may use zustand. Nothing else in the base does.
- Every control works with the keyboard and has a name a screen reader can say.
- An error that nothing catches, or a failed promise nobody waits on, shows an error notice (`src/window/failure-notices.ts`). The browser's console keeps the details.

How to change it: [change-the-ui.md](../../handbook/change-the-ui.md).
