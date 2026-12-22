# planet plugin

Planet: track a project so every moment you save is kept, travel back to any of them, share it, and find, like and remix what others share. Each project is a repo with its history, on the local server with Planet on (see [server/README.md](../../server/README.md#planet)). There are no accounts.

## How it works

- **The globe.** A toolbar piece (`globe`) draws a globe button through `watchButton` (`watch-planet.ts`). It follows the connection to the server through `server-check`'s `watchFeature`, so it changes as soon as the server has `planet` or goes away. With no server address set the globe is hidden; when the server does not answer, or has Planet off, it is greyed and its tip says why. A Home tile (`home`) opens Explore.
- **The globe's menu** (`tools/globe-menu.tsx`) is the Planet menu. It says whether the open project is tracked, what it was remixed from, and whether it waits to go online. It offers **Track my project…**, or **Save this moment…** and **Time travel** for a tracked one, then **Explore Planet**, **My projects** and **How it works**. Remix starts from a project in Explore.
- **Calls.** Planet finds the server's address with `server-check`, then calls the routes under `/api/github` itself, since some are `PUT` and the pictures and zip files are not JSON (`planet-request.ts`). Each call waits up to 30 seconds. An answer's status becomes a text key under `problems`. Every answer is checked field by field before it is used (`read-projects.ts`, `read-versions.ts`). The calls are in `explore-calls.ts`, `project-calls.ts` and `version-calls.ts`.
- **Saves.** A project goes to Planet as its save file in base64 (`save-text.ts`). Opening one goes through `api.files.openProject`, the same path as Open a file…, so it is checked and upgraded. Text that is not this app's save is never opened.
- **The Planet page** (`tools/planet-page.tsx`) covers the window: Explore and My projects, the search box, How it works and Back to my project. Escape closes it. Its status line says how the last task went; with the page closed, the result is a notification. One task runs at a time.
- **Explore** (`tools/explore.tsx`, `tools/explore-filters.tsx`) lists 24 projects a page, with Show more. The tags Planet shows first are chips, and the order is Newest, Most liked, Most downloaded or A to Z. Search words use the search route, best match first. The first page of each list is kept in local storage (`browse-cache.ts`), so Explore shows it when Planet can't be reached, and says so.
- **When there is nothing to show** (`tools/explore-problem.tsx`), Explore says why. With no server, or one without Planet, it offers **Open Settings**. Offline, or when a list fails, it offers **Try again**, and it asks again by itself when the server comes back (`tools/use-found.ts`). A Planet with no projects yet reads differently from a search that finds none.
- **Pictures.** The page may only show pictures from itself, so a project's picture is fetched and shown from a `blob:` address. A version has no picture on Planet: Time travel draws the newest six from their saves with the stage's own painter (`thumbnail.ts`, `tools/use-picture.ts`). Each picture is made once. A project with none gets a cover, a few blocks in the theme's colours whose shape comes from its repo's name (`tools/project-cover.tsx`).
- **The viewer** (`tools/project-viewer.tsx`) shows one project up close, with **Remix** as the main action, then Open, Like, **Copy link**, Download (the repo as a zip), Remix with its history and Report…. **All projects**, or Escape, takes it away. A like counts once for this browser's anonymous id.
- **Remix** makes a fork that is yours, with its own owner key, opens it, and tracks it with credit to the original (`tools/explore-tasks.ts`). **Remix with its history** keeps every version.
- **Track my project** makes a repo of the open project, hidden from others, as its first version, with a picture of the stage. **Share on Planet** shows it to everyone with a title, description, tags and a new picture; **Hide from Planet** takes it back (`tools/project-tasks.ts`).
- **My projects** (`tools/my-projects.tsx`) lists the projects this browser tracks, with their pictures and a search box. The picked one's **Time travel** (`tools/time-travel.tsx`) shows its versions newest first, leaving out the one that only saved a new picture when the project was shared. The one the open project is at says **You are here**, with **Undo my changes**; others have **Go back**, which asks first when the project has changes not saved as a moment: go back anyway, save a moment first, or keep editing. Going back uses the `save-points.restore` service, in one edit step, so Undo brings the work back. Time travel also has Share or Hide, **Offer my changes** for a remix (a pull request to the original), **Make a branch**, **Duplicate** (a remix of your own project with its history), Download, and the changes others offered to you, each to open.
- **Offline drafts.** Offline, or when Planet does not answer, Track my project and Save this moment wait as drafts in IndexedDB (`offline-drafts.ts`): a project under a `waiting-…` name, and up to 5 versions for each project. They go to Planet in the order they were saved when the browser is back online, when the plugin starts, and after a task goes well (`draft-sync.ts`, `watch-online.ts`); a waiting project is made first and its drafts move to its new repo. When one fails, the rest of its project wait. Time travel shows each waiting draft, and the newest three versions last seen, so it works offline. A notification says when they went.
- **What this browser keeps.** The owner key of each tracked project, by its repo, with the id of the project here that it tracks, the moment it is at, its newest versions, the likes and reports, and whether How it works was seen, in local storage under `robotblocks-planet:` and the app's folder, never in the project (`memory-storage.ts`, `planet-memory.ts`). Clearing the site's data, or using another browser, loses the keys for good. Keys kept before Planet used repos are left out.
- **Copy link** (`tools/copy-link.tsx`) is in the viewer, and in Time travel for a project of yours that is shared. The button says **Link copied**; when the browser refuses the clipboard, the link shows, to copy by hand.
- **Address.** The Planet page is at `#planet` (`planet-address.ts`), so Back closes it, back to Home or the blocks, and a reload opens it again. Opening a project, or Settings, from Planet adds the project's address after it, so Back returns to Planet.
- **Links.** A page address like `/?id=rain-song` opens that Planet project as it starts, the way Explore's Open does (`open-link.ts`); `?repo=` is read the same, and names in any case. With `&run=true` a notification offers Play once it opens, since a browser plays sound only after a press on the page. The link is then taken out of the address bar, so a reload doesn't open it again. A problem is a notification: with no server it offers **Open Settings**, and when Planet does not answer, **Try again**. A visit by a link skips Home, so what the link says is seen.
- **How it works** (`tools/tutorial-dialog.tsx`) is four short steps, from Track my project to Remix. It shows once, the first time the Planet page opens.

## Needs

- `server-check`: to know whether the server has Planet on, and its address.
- `stage` (optional): to draw the pictures.
- `save-points` (optional): to go back to a version in place.

## Services it gives

None.

## Messages it sends

None.
