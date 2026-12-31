# Plugin API (`@rbs/plugin-api`)

The bottom layer. The types and small helpers every plugin uses. It is the only part of the base a plugin may import.

It imports nothing from the other layers.

## Main files

| File | What it defines |
|---|---|
| `define-plugin.ts` | `definePlugin` and `PluginContents`: everything a plugin's `main.ts` may add |
| `plugin-info.ts` | `PluginInfo`, the label in `plugin.ts`, and `PLUGIN_API_VERSION`. `serverFeature` names the server feature a plugin needs, like `planet`. `linkNames` names what links it opens, so the app turns it on for them |
| `blocks.ts` | `defineBlock` and the six block shapes |
| `slots.ts` | slot definitions, slot types and the values a block's `run` gets |
| `ctx.ts` | `BlockCtx`, the object a block's `run` gets |
| `api.ts` | `PluginApi`, the object a plugin's `start` gets |
| `services.ts`, `messages.ts` | how plugins share services and send messages |
| `server.ts` | `ServerApi`: where the shared server is, for plugins that call it |
| `memory.ts` | thread memory and shared memory for a run |
| `project.ts`, `edit-steps.ts` | the project's data shape, and the edit steps that change it |
| `clear-project.ts` | `clearProjectChanges`: the changes that take away every stack and block, for a step that puts new ones in their place |
| `setting-change.ts` | `settingChange`: the change that sets a plugin's project setting, for an edit step |
| `own-field.ts` | `ownField`: looks up a name that may come from a file, never finding what every JavaScript object has, like `constructor` |
| `project-links.ts` | `listChain`, `listBlocksFrom` and `findParentLink`: read how a project's blocks hang together |
| `match-kept.ts` | `matchKept`: finds which kept work still belongs to a tool block after its blocks changed |
| `show-made.ts` | `applyAndShow` and `showMade`: show the blocks a tool made, as they may land out of view |
| `new-names.ts` | `changesForNewNames`: when a block's name is typed anew, the blocks that pick that name follow |
| `run-hooks.ts` | functions the engine calls at moments of a run |
| `tools.ts`, `pickers.ts`, `settings.ts`, `exporters.ts`, `files.ts` | what a plugin can add to the app. A tool may also name a `description`, a `group` from a plugin's `toolGroups`, a tile `color`, and `opensDocked`. A choice setting may add `moreChoices`, choices worked out from the project as it is now, like names made in it; `choicesNow` gives the fixed choices, then those. A text setting may give `pickFrom`, the values Settings offers in a dropdown, each with its words, or an `isReadable` check for a project's typed text: what fails it is marked wrong and not kept. An exporter may give `fileName`, its file's name without the extension; without one the file is named after the project title |
| `tool-recipe.tsx` | the tool recipe's parts: `ToolActions` (the action bar: one main action first, and a ⋯ menu for the less used ones), `ToolChoices` (chips) and `ToolStatusLine` (the status line) |
| `tool-number-box.tsx` | `ToolNumberBox`: a box for a typed number, taken on Enter or when the box is left |
| `tool-player.ts` | `useToolPlayer`: plays one preview at a time for a tool, with the step that sounds now, and stops it when the tool closes |
| `browser-database.ts` | `requestResult` and `writeCommitted`: wait for a browser database (IndexedDB) request or write, for the app's own database and a plugin's. `keepDatabaseOpen`: opens one, and opens it again when the browser closed it by itself |
| `dropdown.tsx` | `Dropdown`: the one dropdown every plugin and the window use. A button shows the current choice and opens a list; options may have a `description` and a `group` heading. Its look is in `base/app/src/dropdown.css` |
| `choice-menu.tsx` | `ChoiceMenu`: an icon button for a small header that opens a menu of on/off switches and one-of choices, with what is on ticked. It shares the dropdown's look |
| `menu-keys.ts` | `moveMenuFocus`: moves the focus in an open menu. Every menu uses it, so the arrows wrap round, and Home and End go to the ends |
| `trap-tab.ts` | `trapTab`: keeps Tab inside a layer that covers the window |
| `pieces.ts` | buttons, panels, status items and Home tiles (`home`) a plugin puts in the window; buttons in the stage window's header (`stage.buttons`); items of the Help menu (`help.menu`) and of the side panel's Add menu (`add.menu`); a toolbar or stage button can be ready, greyed with a reason, or hidden (`watchButton`); the first-visit intro (`intro` space, `IntroProps`: the base owns Skip, the fade into the next screen, reduced motion and the still fallback) |
| `block-menu-items.ts` | items a plugin adds to a block's menu |
| `project-menu-items.ts` | `ProjectMenuItemDefinition`: items a plugin adds to the project menu. `watchItem` can grey or hide one |
| `templates.ts` | small ready-made stacks: palette entries, and the `example` of a block or a Guide page |
| `actions.ts` | `api.actions`: every action a press in the app does, like opening any tool or saving a picture, for a plugin that does things for the user when asked. `listOffPlugins` gives the plugins the user can turn on. `playFrom` plays from a block, or loops it |
| `icons.tsx` | the base's icons, with `Icon` and `IconButton` |
| `dialog-box.tsx` | `DialogBox`, the one dialog every plugin uses |
| `assets.ts` | `api.assets`: keeping and reading a project's sounds and pictures |
| `shortcuts.ts` | `ShortcutDefinition`: a plugin's Alt shortcut, like Alt+E. Its `keys` are Alt and one letter or digit, with Shift if wanted, read by where the key sits. It does nothing while typing, and the base's own keys always win. Help › Keyboard shortcuts lists it with the plugin's words |
| `help-pages.ts` | `HelpPageDefinition`: a page a plugin adds to Help › Guide, with words and stacks of blocks to try |
| `name-key.ts` | `nameKey`, the rule for when two names in name slots match |

## Rules

- Every public export has one short doc line saying what it is for.
- Add, don't change: renaming or removing a field breaks plugins.
- A breaking change raises `PLUGIN_API_VERSION`. Open an issue first.

How to use it: [add-a-plugin.md](../../handbook/add-a-plugin.md), [add-a-block.md](../../handbook/add-a-block.md).
