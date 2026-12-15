# planet plugin

The Planet tool: share projects online, and find, open and remix what others share. It needs the local server with Planet on (see [server/README.md](../../server/README.md#planet)). There are no accounts.

## How it works

- When the window opens, it asks `server-check` whether the server feature `planet` is on (`tools/use-server-feature.ts`). When it is off, the window says why and offers **Try again**; the rest of the app keeps working.
- **Explore** lists the newest shared projects, 12 at a time, with their pictures. The search finds words in the title or description, a tag, and orders by newest or most remixed (`tools/explore.tsx`). Only the answer to the newest search or page is shown, so an older one that answers late never replaces it.
- **Open** fetches the shared save file and hands it to `api.files.openProject`, the same path as Open a file…: it asks "Replace or merge?", and the project is checked and upgraded like any file (`planet-actions.ts`). After Cancel, or a file that can't open, the status says "Nothing was opened." instead of "Opened.".
- **Remix** opens the same way, then remembers the project it opened as. Publishing that project sends it as a remix, so the server records where it came from (`tools/planet-tasks.ts`).
- **Publish this project…** sends the open project's save file from `api.files.saveFile()`, with its sounds and pictures, as base64. The dialog shows a small picture of what the stage holds at the end of the project, drawn with the stage's own painter (`thumbnail.ts`). With the `stage` plugin off, the project is shared with no picture.
- Publishing gives back a secret **owner key**. It is kept in this browser with the tool's saved data, never in the project (`planet-memory.ts`). Clearing the site's data, or using another browser, loses it for good: then nobody can update or delete that project, and the dialog says so before publishing. **My projects** lists those projects, to open, update with the open project, or delete.
- **Report…** asks first, then tells the server. After a few reports from different people, the server hides the project.
- Every answer from the server is checked before it is used (`planet-answers.ts`). A picture is shown only when it is a PNG data URL. Each call goes through the `server-check` service's `call` and waits up to 30 seconds. Server errors become plain words under `problems` (`planet-calls.ts`).
- One task runs at a time. Its result is said in the window's status line, which screen readers read out.

## Needs

- `server-check`: to know whether the server has Planet on, and why not, and to call it.
- `stage` (optional): to draw the picture of the project.

## Services it gives

None.

## Messages it sends

None.
