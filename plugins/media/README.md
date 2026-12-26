# media plugin

Pictures, text and sounds: add a picture or sound file to the project, show it on the stage, dress a turtle in a picture, and speak words aloud.

## Blocks

| Palette | Blocks |
|---|---|
| Media | value `image`; commands `show`, `costume`, `clear-media`, `speak`, `play-sound-file`, `stop-sound-file` |

- `image` has a file slot that chooses a picture added to the project. An empty file slot, in `image` and `play-sound-file`, holds `{ asset: '' }`. No file chosen gives no picture; bytes this browser lacks stop the block with "missing file".
- `show` puts a picture at this thread's turtle, `size` steps wide, facing its way, as its own sprite; text or a number is drawn into the picture at the turtle, `size` steps tall, in the turtle's pen colour and font, like `write` (black sans-serif with the turtle plugin off). Each line of the text (split at a new line) sits one `size` below the one before. Another plugin's value, like a pitch, is written as `print` shows it. A turtle that hasn't moved is at home.
- `costume` dresses this thread's turtle in a picture, `size` steps wide (`stage.sprites`); no picture keeps its own look. Play takes it off.
- `clear-media` takes off the pictures this turtle showed. Shown text is part of the drawing, owned by the stack of the turtle the thread drives, so that turtle's `clear` takes it away.
- `speak` reads text aloud with the browser's voice for the app's language, at the thread's run time. Stop silences it. When music is on, a stack that music's Mute or Solo silences doesn't speak either, and the Mixer's volume for the stack sets how loud the voice is. A slider moved while it speaks is heard from the next `speak`.
- `play-sound-file` plays an added sound on the sound clock, like a drum, so it keeps time with the notes. When music is on, it plays at the Mixer's volume for the stack. Mute and Solo don't silence it.
- `stop-sound-file` stops every sound file playing now, whichever turtle started it. With the sound plugin off it does nothing.

## Adding files

**Add a picture, sound or data file…**, in the side panel's Add menu (on a phone, Add at the foot of the Tools tab), picks a file, keeps its bytes in this browser (`api.assets.store`) and adds it to the project in one edit step (`addAsset`), so one undo takes it away. The file slots then list it. A file the store refuses (over 20 MB, or a type it doesn't keep) is not added, and a notice says why. JSON and text files are for the data plugin's `load-heap` and `load-dictionary`.

## Needs

- `stage`: `stage` to show pictures and draw text, `stage.sprites` to dress the turtle.
- Optional: `sound`, to play sound files. With it off, `play-sound-file` stops with a kind error.
- Optional: `music`, so `speak` keeps quiet in a stack that music's Mute or Solo silences, and both sound blocks play at the stack's volume in the Mixer (`mixVolume`).
- Optional: `turtle`, whose `drivenStack` says which turtle `costume` and `show` use, so inside ensemble's `as-thread` they use the named turtle, whose `writing` gives `show` the pen colour and font, whose `drawAfterMoves` keeps `show`'s words inside a note until the turtle's moves before them are drawn, and whose `read` says where that turtle is now, even inside a note, whose moves the turtle's picture shows only later (without it, `show` puts things at home), and whose `spriteId` names the turtle `costume` dresses (without it, `costume` does nothing).
- Optional: `logic`, whose `printedText` writes another plugin's value for `show`.

## Value types

- `media.picture`: `{ picture }`, a `blob:` or `data:` URL made on this device, or empty text for none (`services.ts`). The camera plugin gives the same type.

## Services it gives

- `media`, for its own blocks: the picture or instrument for a file slot value, the list of sound files, and speaking.

## Run hooks

- `prepare`: on every run, live or headless, turns each added file the project uses into a URL and registers each sound as an instrument (`media.file-<asset id>`), so an export plays the sound files without an earlier Play. While a headless render runs blocks (`api.engine.isRendering()`, asked at each use) it speaks nothing, but `show` and `costume` still give their pictures: the stage records them, so the PNG and video exports show them, animated GIFs included.
- `stopped`: stops speaking. Opening another project, or turning the plugin off, lets go of the file URLs.

## Upgrades

- Version 2: an `image` or `play-sound-file` saved by version 1 with an empty text in its file slot gets `{ asset: '' }`, the empty file slot it holds now, so it opens with no problem (`upgrades.ts`).
