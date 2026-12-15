# planet plugin

Planet: share projects online, keep a history of saved moments for each one, and find, open and remix what others share. It needs the local server with Planet on (see [server/README.md](../../server/README.md#planet)). There are no accounts.

## How it works

- **The globe.** A toolbar piece (`globe`) draws a globe button through `watchButton` (`watch-planet.ts`). It asks `server-check` every 10 seconds, and when the page gets focus, whether the server has `planet`. With no server address set the globe is hidden; when the server does not answer, or has Planet off, it is greyed and its tip says why. Pressing it opens the globe's menu.
- **The globe's menu** (`tools/globe-menu.tsx`) says whether the open project is **tracked**, and what it was remixed from. It offers **Explore Planet** and **My projects**, then **Start tracking…** for a project that isn't tracked, or **Save this moment…** and **Time travel…** for one that is.
- **The Planet page** (`tools/planet-page.tsx`) covers the whole window. Its header has the Explore / My projects switch, the open project's main action, and Close; Escape closes it too. Its status line says how the last action went, and screen readers read it out. With the page closed, the result is a notification.
- **Explore** (`tools/explore.tsx`, `tools/search-form.tsx`) lists the newest shared projects, 12 at a time, as cards with their pictures. The search finds words in the title or description and a tag, in the newest or most remixed order. Tag chips come from the projects shown; a chip and the order search at once. Only the answer to the newest search or page is shown, so an older one that answers late never replaces it. Pressing a card opens the **viewer** (`tools/project-viewer.tsx`): a big picture, the words, tags and facts, with **Open**, **Remix** and **Report…**.
- **Open** fetches the shared save file and hands it to `api.files.openProject`, the same path as Open a file…: it asks "Replace or merge?", and the project is checked and upgraded like any file (`planet-actions.ts`). After Cancel, or a file that can't open, it says "Nothing was opened.".
- **Remix** opens the newest version the same way, then remembers the project it opened as, and the version it came from. Publishing that project sends it as a remix of that version (`tools/planet-tasks.ts`), and the server shows "Remixed from …".
- **Start tracking** (Publish to Planet) sends the open project's save file from `api.files.saveFile()`, as base64, with a small picture of what the stage holds at the end of the project, drawn with the stage's own painter (`thumbnail.ts`). With the `stage` plugin off, the project is shared with no picture. It becomes version 1.
- **Save this moment** asks what changed in a short line, makes a new picture, and sends the open project as the next version (`tools/version-tasks.ts`).
- **Time travel** (`tools/time-travel.tsx`) lists a project's versions newest first, as a path. **Open** opens one the way Open a file… does. **Go back** puts it in place of the open project with the `save-points.restore` service, in one edit step, so Undo brings the work back. When the project has changed since it was last saved as a moment here, it asks first: go back anyway, save a moment first, or keep editing. With Save points off, Go back says it needs that plugin.
- Publishing gives back a secret **owner key**. Planet keeps it, with the id of the project here that it tracks, in this browser's local storage under `robotblocks-planet:` and the app's folder, never in the project (`memory-storage.ts`, `planet-memory.ts`). Clearing the site's data, or using another browser, loses it for good: then nobody can change that project, and the publish dialog says so. **My projects** lists those projects, to open, see their Time travel, update with the open project, or delete.
- Planet once kept its owner keys in the Planet tool's saved data. **Settings › Tools… › Planet** opens the Planet page, and moves any keys kept there into Planet's own place, once (`tools/planet-tool.tsx`). Kept data from before versions reads with no tracked project and no remix version.
- **Report…** asks first, then tells the server. After a few reports from different people, the server hides the project.
- Every answer from the server is checked before it is used (`planet-answers.ts`). A picture is shown only when it is a PNG data URL. Each call goes through the `server-check` service's `call` and waits up to 30 seconds. Server errors become plain words under `problems` (`planet-calls.ts`).
- One task runs at a time; the buttons wait while it runs.
- Offline drafts that sync later are not built: saving a moment needs the server.

## Needs

- `server-check`: to know whether the server has Planet on, and why not, and to call it.
- `stage` (optional): to draw the picture of the project.
- `save-points` (optional): to go back to a version in place.

## Services it gives

None.

## Messages it sends

None.
