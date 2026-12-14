# save-points plugin

Save points: named copies of the project, kept in this browser, to go back to later. No server:
they work offline.

## The tool

- **Save points** (`save-points.list`) opens from Settings › Project › **Save points…**, and
  from Settings › **Tools…**.
- **Make a save point** asks what changed; the name starts as the date and time. The list shows
  each save point's name, when it was made and how many blocks it holds, newest first.
- **Restore**, **Rename** and **Delete** are on each row. Delete asks first, since it can't be
  undone.

## How it works

- Each save point is a copy of the whole project (`make-save-point.ts`). The bytes of its
  pictures and sounds are kept too, because the app deletes stored files no project uses each
  time it starts.
- Save points live in their own IndexedDB database, apart from the app's projects
  (`save-point-database.ts`). Each save point is one record, found by its project's id. File
  bytes are kept once each, by hash, in a second store that all save points share; bytes no save
  point uses any more are deleted. The list never reads file bytes: only a restore does.
- Each change (make, rename, delete) is one transaction that reads what the browser has now, so
  two tabs or two quick clicks never undo each other.
- A project keeps at most `MAX_SAVE_POINTS` (50). A new one past the limit drops the oldest.
  A copy of the app in another folder of the same site has its own database.
- Restore is one edit step: it takes every stack, block and file out, sets the plugin data and
  settings that differ, and puts the saved stacks, blocks and files in (`restore-step.ts`). So one
  Undo brings back the work from before it. The title stays as it is.
- Upgrade steps run only when a project opens, and a plugin can't run them. So a save point
  whose plugin list names an older version of a plugin than the open project's list does can't
  be restored; the tool says so (`canRestore`). The open project's list names only the plugins it
  was last opened with, so a plugin first used since then isn't checked.
- Deleting a project leaves its save points in this browser: a plugin can't see which projects
  exist.
- In a browser with no storage, like some private windows, the tool says it can't keep save
  points.

## Needs

None.

## Services it gives

None.

## Messages it sends

None.
