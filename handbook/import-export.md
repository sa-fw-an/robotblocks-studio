# Import and export

Each file type is its own plugin, like `export-midi` or `import-abc`. Make one with `pnpm new-plugin` first ([add-a-plugin.md](add-a-plugin.md)).

## Save to a new file type (exporter)

An exporter shows up in the project menu's **Export…**. Add it to `exporters` in `main.ts`:

```ts
export default definePlugin({
  exporters: [
    {
      name: 'png',
      label: 'export-png.label',
      extension: 'png',
      mimeType: 'image/png',
      async run(_project, ctx) {
        const render = await ctx.render();
        return paintPng(ctx.api.services.get<StagePictureService>('stage.picture'), render);
      },
    },
  ],
});
```

`run` gets the project and a `ctx` with:

| Use | Gives you |
|---|---|
| `ctx.render()` | a headless run of the project: every booking (notes, lines…) and message, with its run time. It stops at 60 seconds of run time unless you ask for more, like `ctx.render({ maxTime: 600 })` |
| `ctx.blocksPicture()` | an SVG picture of the blocks |
| `ctx.playerPage()` | a standalone play-only HTML page |
| `ctx.showProgress(share)` | a bar with **Cancel**, moved to `share`, from 0 to 1. Only for files that take a while |
| `ctx.signal` | aborted when the user presses Cancel. If you show a bar, check `ctx.signal.aborted` as you go, stop, and return `undefined` |
| `ctx.api` | your plugin's `api`, for services |

Return a `Blob`, bytes or text. For a big file return a `Blob`, which the browser may keep out of memory. The app names the file after the project, unless the exporter gives its own `fileName`.

When there is nothing to save, like a project that plays no sound, say why with `ctx.api.notify` and return `undefined`. The app then downloads nothing and adds no message of its own.

Read from the **render**, not from the blocks. The render is what the program really did, so the file matches what the user heard and saw.

## Open a new music file type (song reader)

Music files (MIDI, ABC, MusicXML) all open in the Import music window of the `import-song` plugin. Your plugin only reads the file into one shared song shape.

1. Add `needs: ['import-song']` to `plugin.ts`.
2. In `start`, add a reader:

   ```ts
   start(api) {
     const importSong = api.services.get<ImportSongService>('import-song');
     importSong.addReader({ extensions: ['.mid', '.midi'], read: readMyFile }, api);
   },
   ```

3. `read(bytes)` gives back `{ songs: [...] }`, or `{ problem: 'textKey' }` for a broken file.

See `plugins/import-midi/` for a small real one.

## Open any other file type (file opener)

For a file that becomes a whole project, add an opener with `api.files.addOpener`:

```ts
start(api) {
  api.files.addOpener({ extensions: ['.wig'], open: openWiggleFile });
},
```

`open(file)` gives back one of:

- `{ kind: 'project', text, title }`: the project file text to open.
- `{ kind: 'handled' }`: your plugin showed the file itself, like Import music does.
- `{ kind: 'problem', key }`: a text key that says what is wrong.

## Work with whole project files

A plugin can reach the project's own save file (`.rbs`) through `api.files`:

| Use | Gives you |
|---|---|
| `api.files.saveFile()` | the open project's save file as bytes: the same bytes **Download a file** writes, with its sounds and pictures, and with every plugin it uses listed |
| `api.files.readFile(bytes)` | `{ project }`: the project in those bytes, read, upgraded and repaired the way opening does, but **not** opened. Or `{ problem }`: why it can't be read, like `'damaged'` or `'newerFormat'` |
| `api.files.openProject({ bytes, title })` | `true` once the project was replaced or merged; `false` after Cancel, or when the file can't be opened. It opens the bytes the way **Open a file…** does: it asks "Replace or merge?" (naming `title`) and shows what the open check found. A file that can't be opened shows the usual error notification |
| `api.files.openAsNew(projectText)` | nothing. It opens project text as a new project with its own card in My Projects, and asks nothing, so the open project stays as it is. It throws when the text can't be opened |
| `api.files.replaceOpen(projectText)` | nothing. It puts project text in place of the open project, the way **Replace** does, and asks nothing, so ask first. The old project is kept first, as in `beforeReplace` below. It throws, and changes nothing, when the text can't be opened or there is no room to keep the old project |
| `api.files.blocksPicture(project)` | SVG text of the project's blocks, as the editor draws them, in the theme's colours now. The project need not be open: pass one from `readFile`. A block whose plugin is off is grey. A project may come from someone else, so show the SVG as an image, like `<img src>` with a `blob:` address, and never put it in the page as HTML. Draw it again when the theme changes |
| `api.files.beforeReplace(keep)` | a function that removes `keep` again. **Replace** puts another project into the open one, which keeps its id and its card in My Projects. Just before, while the old blocks are still open, the app calls `keep({ title })` with the title of the project coming in, and waits for it. Save points use it to keep a copy of the old project. It is only called when the open project has something the user made. Reject when you couldn't keep a copy. When no keeper kept one, the app puts a copy in Recently deleted |

`readFile` keeps the file's sounds and pictures in this browser, so the project's `assets` can go straight into an edit step with `addAsset` changes. To put the read project in place of the open one, build one edit step that removes what is there now and adds what the read project holds. Then a single Undo brings the old project back.

## Reading files safely

A file comes from the user, so treat it as untrusted data:

- Read it with a parser (`JSON.parse`, `DOMParser`, your own reader). Never `eval` it or run anything from it.
- A broken file gives a **problem** with kind words. It never throws an error at the user.
- A huge or looping file must not hang the app. Put a limit on sizes and stop on loops.

## Convert by behaviour, not by name

When you turn another app's block or event into ours, match what it **does when it runs**, not what it is called. Two blocks with the same name can act differently.

- Read the other app's run-time code for that block: what it changes, and what it resets.
- Pick our block or blocks that do the same.
- Write a test that opens a small file and checks the project we make. Better: run it and check the result (see [testing.md](testing.md#run-a-block-in-the-real-app)).

Don't test a conversion only against files that were made by the same conversion. They will always agree with it, even when both are wrong.

## Test it

- Keep a few small sample files in `tests/files/`.
- Test that each opens, and that a broken one gives a problem.
- For exporters, test the file's contents from a known project. See `apps/studio/tests/export-midi.test.ts`.
