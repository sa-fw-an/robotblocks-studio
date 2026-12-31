# rhythm-maker plugin

The Rhythm maker tool. One ruler for each drum: split its pieces, join them, resize them, make them rests or tap a rhythm into them, hear it, and save it as blocks.

The `rhythm-maker` block sits in the Tool blocks palette. Clicking it opens the rulers, set up by the blocks in its mouth: each `drums.set-drum` makes a drum ruler, and each `music.set-instrument` an instrument ruler, as long as the `music.rhythm` blocks inside it. An instrument ruler plays middle C on its instrument. A `logic.repeat` with a plain number inside it adds the pieces in its mouth that many times, at most 256 pieces in all, so repeats inside repeats can't freeze the page. Without any, the defaults fill in: a snare drum ruler and a kick drum ruler, each one whole note.

The window follows the tool recipe. **Play all** is the main action, first; **Save rhythms** and
**Undo** follow it, and **Save drum machine** and **Clear** wait in the ⋯ menu. Under the bar, chips
pick the mode and, at the far end, **Rows** or **Circle view**. The rulers fill the window: each
ruler is as long as its share of the longest one, and each piece as long as it lasts, so the rulers
line up in time at any width; a piece never gets too thin to press, and the rulers scroll when
there are too many pieces. The status line counts the pieces and rests and says what a click does
in the chosen mode; while it plays, or while Tap counts in and listens, it says so. In the tools
list it is under Make music, in the drum blocks' colour.

A click on a piece does what the mode says, and in the rows a drag along the pieces does more at once:

- **Split**: cuts it into equal parts (2 unless the number box says otherwise, up to 128). A drag makes one more part for each 24 pixels;
- **Join**: ties it to the next piece. A drag joins every piece it crosses;
- **Resize**: a drag moves the piece's end, in steps of **Smallest length**. The length comes from the next piece, or goes back to it; the last piece makes the ruler itself longer or shorter. The left and right arrow keys move the end by one step, and a click makes the piece one step longer;
- **Rest**: makes it silent, or sounding again;
- **Tap**: shows a pad to tap a rhythm on. Pick the ruler, by its chip or by a click on one of its pieces, and press **Start tapping**: four clicks count in at the project's tempo, then the click goes on, and each tap, by pointer or Space, starts a new piece. The last piece lasts as long as its tap is held. Each tap goes to the nearest place on the **Smallest length** (1/12 is a triplet). **Keep rhythm**, or Enter, puts the rhythm in the ruler; Escape drops it.

**Circle view** shows the same rulers as a circle: a ring for each ruler, the first ruler innermost, each piece an arc as long as its share of the ruler, going clockwise from a mark at the top. An arc is pressed like a piece, by a click, a tap, or Enter or Space, and does what the mode says. Each ruler's Play button sits under the circle, in ring order. The arc that sounds is lit while it plays. Pressing Rows shows the rows again.

**Play all**, or a ruler's own Play button, plays at the project's tempo (from music's `music.tempo` service) and goes round again until **Stop**. Each ruler loops on its own length.

The rulers are kept in the project for the tool block (`toolWindow.saveWork`), so closing it and opening it again from the same tool block brings them back. Rulers an older project keeps in one tool-wide setting (`app.toolSaved.rhythm-maker.ruler`) are read once for their tool block when it has none of its own (an upgrade step in `saved-rulers.ts`). When the block's drums or instruments have changed, the rulers of the sounds still there stay and a new sound's ruler comes from the block; **Clear** goes back to the block's setup.

Undo takes back the tool's own changes. Saving writes one edit step, so one undo in the workspace takes it all back:

- **Save rhythms**: one action of `music.rhythm` blocks, merged from every ruler: a piece starts where any ruler's sound starts. Where every ruler rests it is a `music.note` holding a `music.rest`;
- **Save drum machine**: an action for each ruler, of `music.note` blocks holding its drum or a rest, with `logic.repeat` around pieces in a row that are alike. An instrument ruler's notes hold middle C (`music.pitch` C 4) and sit inside a `music.set-instrument` of its instrument.

The parts, each in its own file:

- `rulers.ts`: the ruler model, plain data and plain functions. A ruler names its sound by full instrument name, like `drums.snare` or `sound.violin`;
- `drag-edits.ts`: what a drag along the pieces changes;
- `tap-rhythm.ts`: taps into pieces;
- `circle-geometry.ts`: where each ring and arc of the circle view goes;
- `read-setup.ts`: the tool block's blocks into rulers;
- `write-blocks.ts`: the rulers into one edit step;
- `playback.ts`: the preview, through the `sound` service;
- `tools/`: the window's view.

## Needs

- `tools`: its block sits in the Tool blocks palette.
- `sound`: the preview plays the rulers with `playPreview`, a second at a time, booked at least a second ahead;
  `playPreview` also books the click to tap against, and a tap sounds through `hitNow` or `playNow`.
- `music`, `drums`: the saved blocks are rhythm, note and drum blocks. `drums.names` names the drum rulers.
- `logic`: the saved blocks are in `logic.action`s, with `logic.repeat`.

## Services it gives

None.

## Messages it sends

None.
