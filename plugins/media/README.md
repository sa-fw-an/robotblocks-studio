# media plugin

Pictures, text and sounds: add a picture or sound file to the project, show it on the stage, dress a turtle in a picture (v3's avatar), and speak words aloud. Copied from v3's Media palette (`js/blocks/MediaBlocks.js`).

## Blocks

| Palette | Blocks |
|---|---|
| Media | value `image`; commands `show`, `costume` (v3's avatar, `turtleshell`), `clear-media` (v3's erase media), `speak`, `play-sound-file` (v3's play back) |

- `image` has a file slot that chooses a picture added to the project. No file chosen gives no picture, like v3's empty media block; bytes this browser lacks stop the block with "missing file".
- `show` puts a picture at this thread's turtle, `size` steps wide, facing its way, as its own sprite; text or a number is drawn into the picture at the turtle, `size` steps tall, in black. A turtle that hasn't moved is at home.
- `costume` dresses this thread's turtle in a picture, `size` steps wide (`stage.sprites`); no picture keeps its own look, as in v3. Play takes it off.
- `clear-media` takes off the pictures this turtle showed. Shown text is part of the drawing, so `clear` takes it away.
- `speak` reads text aloud with the browser's voice, at the thread's run time. Stop silences it.
- `play-sound-file` plays an added sound on the sound clock, like a drum, so it keeps time with the notes.

## Adding files

A toolbar button, "Add a picture, sound or data file…", picks a file, keeps its bytes in this browser (`api.assets.store`) and adds it to the project in one edit step (`addAsset`), so one undo takes it away. The file slots then list it. JSON and text files are for the data plugin's `load-heap` and `load-dictionary`.

## Needs

- `stage`: `stage` to show pictures and draw text, `stage.sprites` to find the turtle and dress it.
- Optional: `sound`, to play sound files. With it off, `play-sound-file` stops with a kind error.

## Value types

- `media.picture`: `{ picture }`, a `blob:` or `data:` URL made on this device, or empty text for none (`services.ts`). The camera plugin gives the same type.

## Services it gives

- `media`, for its own blocks: the picture or instrument for a file slot value, and speaking.

## Run hooks

- `prepare`: on every run, live or headless, turns each added file the project uses into a URL and registers each sound as an instrument (`media.file-<asset id>`), so an export plays the sound files without an earlier Play. While a headless render runs blocks (`api.engine.isRendering()`, asked at each use) it shows no pictures and speaks nothing (07 §13.2).
- `stopped`: stops speaking. Turning the plugin off also lets go of the file URLs.

## Converted v3 examples

The examples converter drops v3's pictures (they are large `data:` text, or web addresses outside the app), so a converted avatar or show has an image block with no file: the turtle keeps its own look and nothing is shown, as v3 does with an empty media block. Add a picture with the toolbar button and choose it in the image block to bring it back.
