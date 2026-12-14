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

- Each save point is a copy of the whole project plus the bytes of its pictures and sounds
  (`make-save-point.ts`). The bytes go with it because the app deletes stored files no project
  uses each time it starts.
- Save points live in their own IndexedDB database, apart from the app's projects, with one
  entry per project id (`save-point-database.ts`). A copy of the app in another folder of the
  same site has its own.
- A project keeps at most `MAX_SAVE_POINTS` (50). A new one past the limit drops the oldest
  (`save-point.ts`).
- Restore is one edit step: it takes every stack, block and file out, sets the plugin data and
  settings that differ, and puts the saved stacks, blocks and files in (`restore-step.ts`). So one
  Undo brings back the work from before it. The title stays as it is.
- Upgrade steps run only when a project opens, so a save point made with an older version of a
  plugin the project uses can't be restored; the tool says so (`canRestore`).
- In a browser with no storage, like some private windows, the tool says it can't keep save
  points.

## Needs

None.

## Services it gives

None.

## Messages it sends

None.
