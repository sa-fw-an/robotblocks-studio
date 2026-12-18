# rhythm-maker plugin

The Rhythm maker tool. One ruler for each drum: split its pieces, join them, make them rests or tap a rhythm into them, hear it, and save it as blocks.

The `rhythm-maker` block sits in the Tool blocks palette. Clicking it opens the rulers, set up by the blocks in its mouth: each `drums.set-drum` makes a drum ruler, and each `music.set-instrument` an instrument ruler, as long as the `music.rhythm` blocks inside it. An instrument ruler plays middle C on its instrument. A `logic.repeat` with a plain number inside it adds the pieces in its mouth that many times, at most 256 pieces in all, so repeats inside repeats can't freeze the page. Without any, the defaults fill in: a snare drum ruler and a kick drum ruler, each one whole note.

The window follows the tool recipe. **Play all** is the main action, first; **Save rhythms** and
**Undo** follow it, and **Save drum machine** and **Clear** wait in the ⋯ menu. Under the bar, chips
pick the mode and, at the far end, **Rows** or **Circle view**. The rulers fill the window: each
ruler is as long as its share of the longest one, and each piece as long as it lasts, so the rulers
line up in time at any width; a piece never gets too thin to press, and the rulers scroll when
there are too many pieces. The status line counts the pieces and rests and says what a click does
in the chosen mode; while it plays, or while Tap counts in and listens, it says so. In the tools
list it is under Make music, in the drum blocks' colour.

A click on a piece does what the mode says:

- **Split**: cuts it into equal parts (2 unless the number box says otherwise, up to 128);
- **Join**: ties it to the next piece;
- **Rest**: makes it silent, or sounding again;
- **Tap**: counts in four hits, then splits it where you tap it, rounded to 1/16 notes. A tap that rounds onto the start of the piece, or onto the tap before it, is ignored.

**Circle view** shows the same rulers as a circle: a ring for each ruler, the first ruler innermost, each piece an arc as long as its share of the ruler, going clockwise from a mark at the top. An arc is pressed like a piece, by a click, a tap, or Enter or Space, and does what the mode says. Each ruler's Play button sits under the circle, in ring order. The arc that sounds is lit while it plays. Right to left, the rings go round the other way, as the rulers run right to left. Pressing Rows shows the rows again.

**Play all**, or a ruler's own Play button, plays at the project's tempo (from music's `music.tempo` service) and goes round again until **Stop**. Each ruler loops on its own length.

The tool window keeps the rulers in this browser for its tool block (`toolWindow.saveWork`, one for each tool block in each project, the newest 20), so closing it and opening it again from the same tool block brings them back. Rulers kept by v0.8.9, in its one tool-wide setting (`app.toolSaved.rhythm-maker.ruler`), are read once for their tool block when it has none of its own (an upgrade step in `saved-rulers.ts`). Kept rulers are used only while the block's drums and instruments are the same; **Clear** goes back to the block's setup.

Undo takes back the tool's own changes. Saving writes one edit step, so one undo in the workspace takes it all back:

- **Save rhythms**: one action of `music.rhythm` blocks, merged from every ruler;
- **Save drum machine**: an action for each ruler, of `music.note` blocks holding its drum or a rest, with `logic.repeat` around pieces in a row that are alike. An instrument ruler's notes hold middle C (`music.pitch` C 4) and sit inside a `music.set-instrument` of its instrument.

The parts, each in its own file:

- `rulers.ts`: the ruler model, plain data and plain functions. A ruler names its sound by full instrument name, like `drums.snare` or `sound.violin`;
- `circle-geometry.ts`: where each ring and arc of the circle view goes;
- `read-setup.ts`: the tool block's blocks into rulers;
- `write-blocks.ts`: the rulers into one edit step;
- `playback.ts`: the preview, through the `sound` service;
- `tools/`: the window's view.

## Needs

- `tools`: its block sits in the Tool blocks palette.
- `sound`: the preview plays drums through `hitNow` and instruments through `playNow`.
- `music`, `drums`: the saved blocks are rhythm, note and drum blocks.
- `logic`: the saved blocks are in `logic.action`s, with `logic.repeat`.

## Services it gives

None.

## Messages it sends

None.
