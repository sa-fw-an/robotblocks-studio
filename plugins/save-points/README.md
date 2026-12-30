# save-points plugin

Save points: named copies of the project, kept in this browser, to go back to later. No server:
they work offline.

## The tool

- **Save points** (`save-points.list`) opens from the project menu's **Save points…**, and
  from the tools list.
- **Make a save point**, the main action, asks what changed; the name starts as the date and time. The list shows
  each save point's name, when it was made and how many blocks it holds, newest first.
- The list is a timeline: a dot for each save point on one line, the newest filled.
- **Restore** is on each row, with **Rename** and **Delete** as small icons beside it. Delete asks
  first, since it can't be undone. The status line says how many save points a project keeps.

## How it works

- A save point keeps the project's save file from `api.files.saveFile()`: the same bytes
  Download a file writes, sounds and pictures included (`make-save-point.ts`). Beside it go the name, the time,
  the project's id and its block count for the list.
- Save points live in their own IndexedDB database, apart from the app's projects
  (`save-point-database.ts`). Each save point is one small record, found by its project's id;
  its save file is in a second store, read only by a restore. A copy of the app in another
  folder of the same site has its own database.
- Each change (make, rename, delete) is one transaction that reads what the browser has now, so
  two tabs or two quick clicks never undo each other.
- A project keeps at most `MAX_SAVE_POINTS` (50). A new one past the limit drops the oldest.
- Restore reads the save file with `api.files.readFile()`, which runs the same upgrades and
  repairs as opening, so an older save point comes back upgraded (`restore-save-point.ts`).
  Then one edit step takes every stack, block and file out, sets the plugin data and settings
  that differ, and puts the read project's stacks, blocks and files in (`restore-step.ts`). So
  one Undo brings back the work from before it. The title stays as it is.
- Before a restore changes a project that has blocks, it keeps them as a save point too, named "Before restoring" and
  the save point's name. If that can't be written, nothing is restored.
- Before **Replace** puts another project into the open one, `api.files.beforeReplace` makes a
  save point of the old blocks, named "Before opening" and the incoming title. The project keeps
  its id, so the save point is in its list. If it can't be written, the app keeps the old
  project in Recently deleted instead.
- On `app.projectDeleted`, sent when a project is deleted for good, its save points and their save files go
  too. While the project waits in Recently deleted they stay, so a restored project still has them.
- In a browser with no storage, like some private windows, the tool says it can't keep save
  points.
  When the storage fails to open, the next action tries to open it again.

## Needs

- `tools` (optional): the tools list shows Save points in its Project group.

## Services it gives

- `save-points.restore` (`services.ts`): puts a save file in place of the open project in one edit step, the same way **Restore** does, with a save point of the work before it named "Before going back". Planet uses it to go back to a saved version.

## Messages it sends

- `save-points.restored`, with `{ projectId, made }`: **Restore** put a save point back in the open project. `made` is when that save point was made. Planet uses it to see that the blocks are from before a Replace. The `save-points.restore` service doesn't send it.
