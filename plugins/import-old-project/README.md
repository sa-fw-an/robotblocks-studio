# import-old-project plugin

Opens projects saved by **Music Blocks**, the app this one grew from, as projects here: its `.tb`
files and the pages its "Save as HTML" writes. In its `start` it adds a file opener for `.tb` and
`.html` with `api.files.addOpener`. The app gives the opener each such file; the opener gives back
our project file's text and its title, or the text key of a problem.

## Blocks

None.

## How a file is read

- **`.tb` files** (`read-old-file.ts`) are JSON: a list of blocks, each
  `[id, name or [name, { value }], x, y, connections]` (`old-block.ts`). Entries that aren't blocks,
  like a recording of the turtle's moves, are left out. Only `JSON.parse` reads the text.
- **Saved pages** keep the same JSON in `<div class="code">`, with `&`, `<`, `>`, `"` and `'` written
  as `&amp;`, `&lt;`, `&gt;`, `&quot;` and `&#039;` (`&#39;` in older pages). The page's `<title>` names the
  project; a `.tb` file is named after its file name.
- A page with no such element, like this app's own play-only page, is `notOldProject`. Text that isn't
  JSON is `damaged`, and JSON that isn't a list of blocks is `notOldProject`.

## How blocks are turned into ours

Music Blocks lists a block's docks in order: the block above, its arguments, its clamps, then the
block below. Each block becomes ours (`convert-blocks.ts`) by:

- **A plain rule** (`logic-rules.ts`, `art-rules.ts`, `music-rules.ts`, `sound-rules.ts`,
  `more-rules.ts`): our block's name, a slot for each argument and a mouth for each clamp. Literal
  blocks (numbers, words, solfège, drum, noise and instrument names, colours) become slot values
  (`old-values.ts`): `sol♯` is `sol#`, `kick drum` is `kick`, `noise2` is `brown-noise`. A divide of
  two whole numbers in a note value stays an exact fraction, `1/4`. Music Blocks played its kick drum for a drum name it didn't
  know, so a fixed drum name our kit lacks, like a text `box` in a drum block, becomes `kick`
  (`unknown-drums.ts`). A drum name worked out while running stays as it is.
- **A special rule** (`special-blocks.ts` and the files it gathers) where one block needs more:
  pitch (with octaves worked out while running, scale degrees with a sharp or flat, and "rest"),
  rhythm and tuplet values, the start block's turtle name, add-to and add-1 on a box or a turtle
  value, do and calculate with inputs, listen (a turtle's click becomes a sensors Start), begin and
  end fill (our fill holder), print of a grid (our grid or staff), set key worked out while running,
  random between two solfège names, note to frequency (our pitch to hertz, from the same name and
  octave), note in milliseconds, a transpose by part of a semitone (our
  transpose by ratio, as for the old 50 cents block), make block and connect blocks, the heap and
  dictionary loaders, and media.
- **Left out:** the layout blocks (`vspace`, `hidden` …) and the blocks that save a drawing or a score
  while running (`savesvg`, `savelilypond`, `saveabc`): saving is in the Export menu here. The blocks
  below move up.
- **A placeholder** for anything else: a block named `old-app.<old name>`, keeping its value as `value`,
  its arguments as `arg1`, `arg2` … and its clamps as `mouth1`, `mouth2` …. No plugin is called
  `old-app`, so it opens as a grey placeholder and a thread stops when it reaches it; the rest runs
  . Pictures written into a placeholder's value are left out.

A start block the old app saved as muted (`"muted": true`) opens with music's **Mute** on, kept as
music's plugin data. The old app saved no solo, so none comes over.

A broken file can't hang the importer: each block is converted once, and a loop of links stops.

## Where the result still differs

Each rule copies what the old block does while running. These differences stay, because our
blocks work this way on purpose:

- **Scroll:** sideways is turned round to match, but our turtle moves with the drawing; the old one
  stayed where it was on the screen.
- **Clear:** our turtle goes home with a fresh pen, so its translucency resets. The old app kept it.
- **The old set master volume holder** becomes our set volume holder, which changes only the
  notes of its own stack, not every sound.
- **Translucency over 100** stops at 100 here; the old app wrapped round to 0.
- **An arc with a negative radius** turns the block red here.
- **Random between fractions** turns the block red here: its slots take whole numbers.
- **Note to frequency** gives the exact hertz in the thread's temperament here; the old block
  rounded it to a whole number.

## Pictures and sounds

Music Blocks keeps a picture or sound inside the project as a `data:` text (`kept-files.ts`). Each
PNG, JPEG, GIF, WebP or SVG picture and each WAV, MP3, OGG, WebM or MP4 sound is decoded and kept
with `api.assets.store`, once each, before the project opens, and the block's file slot points at it:
a media block's picture, a picture typed straight into show or costume, and a custom sample's sound
file. A file over 20 MB, a web address or any other type is left out.

## What it reports

With the project, the opener gives `reportLines`: lines for the open report, in this plugin's words
(`report-words.ts`). One line counts the placeholders and names each old block once, like
"This Music Blocks project uses 3 blocks this app doesn't have … : notecounter, openpalette."
Another names the save blocks that were left out, and says saving is in Export here. Another names
the drum names that became the kick drum. Each
placeholder on the workspace shows its name, `old-app.<old name>`, so it is easy to find.

The open check finds each placeholder's plugin, `old-app`, missing. When an opener gives lines,
the app shows them in place of its own "needs the … plugin" lines, so the report says "uses 3 blocks
this app doesn't have", not "3 blocks need the old-app plugin".

## The project it makes

Our project file: a new random id, the title, today's date, the old stacks where they were,
the kept files as assets, and an empty plugin list. The plugin list stays empty so no upgrade step
runs on blocks that are already in today's form; saving lists the plugins the blocks use.

## Needs

Nothing. The project it makes uses the blocks of logic, turtle, stage, music, drums and the other
plugins; any that are off are offered when the project opens, like any project's.

## Services it gives

None.

## Messages it sends

None.
