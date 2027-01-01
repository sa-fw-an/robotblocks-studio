# live-score plugin

The Live score tool: the program drawn as sheet music while it plays, one timeline for every
turtle (thread). It draws only what played, from messages; the project is read only for
a stack's pickup and for edits.

## Blocks

| Palette               | Blocks                                                             |
| --------------------- | ------------------------------------------------------------------ |
| Tools (`tools.tools`) | `live-score` (Start, trigger `tool`): a click opens the Live score |

## The tool

- **Play** comes first in the bar; the status line says what an edit did. The score is kept from
  its start, so a window opened mid-run shows the whole run. A new run empties it at `run.started`
  or its first `run.threadStarted`, whichever comes first after `run.finished` or `run.stopped`;
  Stop leaves it on screen. Each pass of a looped part (`run.passEnded`) starts it afresh too. A headless render never reaches it.
- Each thread is named by its Start block, or "turtle 2" without one; ids count from 1 in the
  order of `run.threadStarted`. The window draws at most once a screen frame, after a change.
- Everything sits at the run time it happened: x is seconds × 100 pixels, so the rows line up
  by themselves. Time flows left to right in every language, as sheet music is written.
- **Pitch and drum staves** follow the `score` service's `writeHeard` (the exporters' rules):
  key, time signature and tempo at the start and where they change, rests (whole-bar ones too),
  ties, tuplets; accidentals by the bar, beams as the score joins them, stems by the note farthest from the
  middle line (drum stems up). In a chord, heads a second apart stand either side of the stem, accidentals step left until clear, dots share one column (`chord-places.ts`), and the bar line leaves them room. Heads keep their run time and block (`data-block`, a button), so
  only spacing is by time, widened only where a bar line, key or meter needs room; a faint line shows how long each sounds. The pitch staff is named by
  its first instrument (`sound.names`), and later ones are written above it ("to Flute").
- **Piano roll:** the Staff/Piano roll switch turns each pitch staff into a row per key, keys
  named on the left (`C4`, `C♯4`…), each note a bar as long as its sound, joined to the bar before
  when a tie held it on (`heldHz`). A bar sits at the height it sounds (music's `hz`, against
  the project's A4 and the first meter from `music.settings`, as the staff spells it), so a pitch between two keys sits between their rows, its tooltip giving the cents; a pitch with no hertz
  sits by its name. The keys sounding now show in the theme's accent, never black.
- **Condensed:** the Separate parts/Condensed switch puts every thread's pitches on one grand staff, a reduction: from C4 up on the treble staff, lower on the bass. Parts sharing a staff in a bar point their stems up (the higher half) or down (the lower half); parts of one direction and one rhythm merge into chords, otherwise later ones move a head right; a unison of one value shares a head, of two values, or notes a second apart, the lower moves right until it is clear. Rests are hidden. Bars, key, meter and tempo come from the first part; parts in different meters make it unavailable, and the score says why. Drums keep their own staves. A view only: an edit tried there says "Switch to Separate parts to edit."
- **Drum staff:** the kit by the score's drum key and heads (× hi-hat, crash, clap; diamond ride
  bell, splash; triangle cowbell). Every other sound is on the one-line **percussion line** under
  it, named where the sound changes; its heads can't be dragged, as the line has one place.
- **Turtle clef:** one kind of move per line, top to bottom: forward, back, left, right, set. A
  stem's arrow is ↑ or ↓, a turn's ↱ or ↰ (the turtle's own sides), its number above; an arc
  curves on the right line (positive angle) or left. Set heading is a big head with `heading`
  inside, set x/y and bezier two stacked heads (x over y). Moves at one moment are grace moves just before it, in the
  order they ran. Each move is a button with its block's id; its tooltip says what it did.
- **Turtle poses:** a tiny turtle under each move faces `to.heading`, like a dance score's figures.
- **Floor plan and path strip:** the turtle clef's name cell shows the whole path so far. A row
  above the clef has one square per bar: the drawing up to that bar's end, its own lines in the
  accent, each fitting its drawing (`from`, `to`); pen-up moves are faint and dotted. A bezier
  shows there as a straight line from `from` to `to`, as the message carries no control points.
- **Keyboard and screen readers:** the score is one Tab stop. Left and Right go note to note in
  time, Up and Down to the nearest note on the staff above or below. Each note reads out what and
  where it is, like "C 4, quarter note, bar 2, turtle 1". Picked shows in accent.
- **Click to find:** a click or tap on a note, drum or move (or Enter) shows its block.
- **View and Edit:** a switch beside Staff/Piano roll. The window opens in **View**, so nothing changes by accident: a click or tap highlights a note and shows its block, and that is all. Only **Edit** turns on everything below: drags, the edit keys, the number box, adding notes, and the Tie and Tuplet… buttons.
- **Editing:** the score changes the blocks, never a copy, one edit step per change (source
  `tool`), so Undo works. A polite status line under it says what changed, or why it couldn't.
  Only a value typed into a slot changes; a plugged one says "This comes from other blocks.
  Change it in the blocks." Space or a tap picks a note for the keys and buttons below; Escape
  drops it. A changed note shows dashed until the next Play. Changing a note whose block played
  more than once (inside `repeat 4`, say) says "Changes all 4 places this block plays".
  - Drag a pitch head up or down (or Up and Down on a picked pitch): the `music.pitch` block's
    pitch, and every block a tie joins to it (`tiedPitchBlocks`, `heldFromBlocks`), move one written step
    in its kind of names (`sol` to `la`), keeping its accidental (`ti` up is `do` an octave up); a roll row
    is a step. Heads rise as many semitones as the block (`mi` to `fa` in `transpose 2` shows `sol 4`).
    Hertz, a scale degree, a null `pitchShifts` (`invert`) or tied blocks written differently change only in blocks.
  - Drag the end of a piano-roll bar (or Shift+Left and Shift+Right on a picked note or drum):
    the `music.note` block's value, snapped to 1, 1/2, 1/4, 1/8, 1/16 or 1/32, saved as the
    note value slot saves it (`1`, `1/2`…). Every note of that block grows or shrinks at once.
  - Drag a drum head up or down (or Up and Down on a picked drum): the `drums.play-drum`
    block's drum becomes the drum on the line it lands on. Only lines where a drum of this run
    sits have a drum, through `placeDrum`; the head goes to the nearest of them on the side it
    moved to. A drum made by `set-drum` names a pitch block, so it can be found but not moved,
    and the score says so.
  - Double-click a turtle move (or F2): a small box opens over it, one number field per slot
    (`steps` for forward and back, `degrees` for left, right and set heading, `angle` and
    `radius` for an arc, `x` and `y` for set x/y). Enter writes the changed numbers, Escape or
    clicking away closes it, and focus goes back to the move. Only numbers typed in can change.
  - Click an empty spot in a thread's piano roll (or Insert on a picked roll bar, for just after
    it): a new `music.note` with a 1/4 value holding a `music.pitch` of that row less the
    `noteShift` there (a letter, sharp for a black key: C5 in `transpose 2` writes A♯4), linked
    as the `next` of the note block that played just before that spot, or at the end of the
    thread's stack (`run.threadStarted`'s `stack`) when none did. Only when that note block
    played exactly once, with a shift not null; otherwise the score says why.
  - T, or Tie in the toolbar (shown while a note is picked, for touch): puts its `music.note`
    and the next one (the block right after it) in a new `music.tie`, or takes the `tie` it is in
    away. A tie joins only a pitch both notes play, so a chord ties just the pitches it shares
    (music's `heldHz`); notes with no pitch in common are not tied, and the score says why.
  - A digit, 2 to 9, or Tuplet… and a count in the toolbar: puts the note and the next ones,
    that many in all (note blocks in a row, values typed), in a new `music.tuplet`, or takes the
    `tuplet` it is in away. The notes count in their shortest common value and fit the time of
    the largest power of two below that count: three quarters get `1/2`, a quarter and an eighth
    `1/4`, five sixteenths `1/4`. A power-of-two count needs no tuplet, and the score says so.
- **Playback,** only while stopped, quietly, through `sound`: pointing 250 ms at a note, or P on
  it, plays it once (at most 0.4 s), its pitches at music's `hz` on its own instrument, or its
  drums. A bar's number (Enter, Space or a click) replays that bar at its own timing.
- **Loop brackets:** logic's loops send `logic.passStarted` as each pass begins and
  `logic.loopEnded` when they finish. Each run of a loop (its passes from 1 on) gets a thin
  bracket above the thread's staves, marked "×4", with a light divider where each later pass
  starts. A thread plays one thing after another, so it spans everything from the run's first
  pass to its end, notes from an action called in the loop too (a run not ended yet spans all
  since). Nested loops stack, the outer one higher. A bracket is a button: a click or Enter shows
  its loop block.
- **Bar lines** come from the written bars: one before the first note or rest of each bar. Every bar has its number: a button in the keyboard order, its tooltip "Play bar 3". A new meter starts a new bar at the thread's next note. A key or meter change at a bar line sits just after it, and the line moves left to make room, so the change never touches the bar's first note (every staff of a thread leaves the pitch staff's room). Where the notes around a bar line, or around a key change in the middle of a bar, are too short to leave room for it, the time between them is drawn wider, the same on every staff, so nothing covers the note before (`bar-room.ts`). In the piano roll, which writes no signs, a bar line stands right where its bar starts. A grand staff writes its key on both staves, one above the other. A **pickup** (the stack's `music.pickup`, read through the score's `pickupOf` as the thread starts) is a short bar 0 with no number; its notes read out "pickup".
- **Key in force:** the staff names stay in view while the timeline scrolls, and a pitch staff's name cell repeats the key after its clef, as sheet music writes clef and key again at the start of every line: the last key signature that has scrolled in under the names (`key-in-force.tsx`), on both staves of a grand staff, in Separate parts and Condensed. Before scrolling it shows nothing, as the timeline's own key is in view; C major shows no signs. The time signature is not repeated. The name column has room for seven signs.
- **Playhead:** a thin line at the run time sounding now, from the audio clock, moved on every screen frame while the program runs. The view follows it until you scroll sideways; **Follow** brings it back.
- **Fits its music:** the score's frame is only as tall as its staves, plus one staff of room below the last (`ROOM_BELOW_PIXELS`), and only as wide as its bars; it grows a staff at a time as turtles arrive, up to the window's room, then scrolls. It never shrinks below its first staff, any loop brackets over it and the room under it (`use-first-row-floor.ts`): a window too short for that scrolls itself, and a zoom there keeps its point by scrolling the window too. Nothing is stretched to fill the window, and before the first Play only the words show. The window opens just big enough for the toolbar and one staff at 100%, then grows with the music, up to the room in the workspace, until the user moves or resizes it.
- **Toolbar:** buttons with an icon and its words, on rows that wrap: Staff/Piano roll, View/Edit and Separate parts/Condensed as framed two-way switches, then Follow and the zoom (−, the percentage, +).
- **Grand staff:** its bass staff sits two staff heights under its treble staff, with room for ledger lines round middle C; a brace and a system line join the two, and bar lines run through both, in Separate parts and in Condensed.
- **Zoom:** − and + in the toolbar (a short glide, none with less motion), Ctrl or Cmd with the wheel, or a pinch zoom the staves and piano roll round the pointer or the view's middle, from 50% to 300%; the percentage button puts it back to 100%, which draws the score 1.25 times its own size (`DEFAULT_SCALE`), to read comfortably. The zoom lasts while the window is open and is never saved. A drag on a zoomed score counts in the score's own pixels.

The parts, each in its own file:

- `read-messages.ts`: checks each message's fields, since they come from other plugins;
- `live-score.ts`: the score model, plain data and plain functions, with no React;
- `score-layout.ts`: plans every staff, and the one timeline they are all drawn along;
- `bars.ts`: which bar each note starts in, from the project's meter and music's changes to it, and where bar lines go;
- `heard-notes.ts`, `written-*.ts`, `accidentals.ts`, `beams.ts`, `stem-lines.ts`,
  `key-signature-signs.ts`, `instrument-names.ts`: the written notes and notation rules;
- `score-keeper.ts`: listens to the messages and keeps the score for the window;
- `read-pitch.ts`, `staff-layout.ts`, `note-heads.ts`: pitch names, the staves' lines and steps, a note value's head;
- `staff-glyphs.ts`, `staff-symbols.ts`, `rest-place.ts`: the clefs and accidentals as outlines measured in steps (a music font's letters sit differently in every font), and where each clef, sign, time signature number, dot and rest sits on the lines;
- `piano-roll-plan.ts`, `condensed-score.ts`, `condensed-voices.ts`: the piano roll, and Condensed;
- `turtle-clef-plan.ts`, `move-words.ts`, `turtle-path.ts`: where each move goes on the turtle clef, its words, and the lines the moves drew;
- `path-strip-plan.ts`: the path each square of the path strip draws, going on from the square before;
- `loop-brackets.ts`: which notes and moves came from one run of a loop, and its passes;
- `note-labels.ts`, `note-keys.ts`: what each note reads out, and where the arrow keys go;
- `timeline.ts`, `score-playback.ts`: where a run time goes, and playing a note or a bar;
- `slot-edits.ts`: reads a slot before an edit and builds the edit step that sets it;
- one edit each: `pitch-step.ts` and `edit-pitch.ts` (a pitch by written steps),
  `note-value-snap.ts` and `edit-length.ts` (a note's value), `edit-drum.ts` (a drum's line),
  `edit-move.ts` (a move's numbers), `add-note.ts` (a note from the piano roll), `edit-tie.ts`,
  `edit-tuplet.ts` and `tuplet-value.ts` (ties and tuplets), through `holder-edits.ts` and
  `block-links.ts` (a holder put round notes or taken away), `played-note.ts`;
- `tools/`: the view; `note-edits.ts` turns a drag or key into an edit, `note-actions.tsx`
  gives the picked note's buttons. Every change writes the notes again from bar 1, but a head, stem, beam or bar is drawn again only when it differs (`same-data.ts`).

## Needs

- `tools`: its block sits in the Tool blocks palette.
- `music`: notes from `music.notePlayed`, bars from `music.meterChanged`, A4 from `music.settings`.
- `score`: writes the notes and places the drums, by the sheet music exporters' rules.
- `drums`, `turtle` (optional): drums only play with drums on; moves come from `turtle.moved`.
- `logic` (optional): the loop brackets come from `logic.passStarted` and `logic.loopEnded`.
- `sound` (optional): playback, and instrument names; without it, nothing plays.

## Services it gives

None.

## Messages it sends

None.
