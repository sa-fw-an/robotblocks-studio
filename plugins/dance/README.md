# dance plugin

Blocks that make drawings move with the music. They hear every stack that sounds, the drums and the notes.

## Blocks

| Palette | Blocks |
|---|---|
| Dance (`dance`) | `when-drum-plays` (Start): any drum, or one kind of drum. `when-note-plays` (Start). `music-loudness` (Value), 0 to 100. `note-height` (Value), 0 to 100. |

## How it works

Music tells the plugin of each note as a thread plays it (`hear-notes.ts`), in Play and in a headless run, so a video or picture shows what Play shows.

**Dance stacks** are started by the block that played, at the run time the note is heard, which a groove may move.

- A chord starts them once. A rest, a pitch a tie holds on, and a note nobody hears (its stack is muted or left out by a solo, or its volume is 0) start none.
- The choices of `when-drum-plays` are kinds of drum: `snare` is any snare of the kit. Sound effects, noises and other drums, like the taiko, start only `any`.
- A dance stack that is still running starts again from the top. Two notes at the same moment run it once, unless it has already begun to draw.
- What a dance stack plays starts no dance stack, and neither does what it starts, like a broadcast. Two of them could otherwise start each other for ever.
- They don't keep Play going: it ends when every stack has ended.
- Each has its own turtle, which goes on from where it was.

**`music-loudness`** is worked out from the notes, never from the speakers (`sound-levels.ts`). A sound starts at its volume, turned down by the Mixer, and falls evenly to 0 as it ends. The loudest sound counts; sounds don't add up. The master volume blocks don't change it.

**`note-height`** is 0 at C2 and below, 20 more each octave, and 100 at C7 and above. It keeps the last note's height until the next one. Of the notes that start together, in one stack or several, the highest counts.

**Notes that start at the very moment a Value is read count.** The Value first lets the other threads take their turns at that moment (`catch-up.ts`), so the order of the stacks doesn't change what it gives.

Tapping a stack forgets the sounds of the run before.

## Needs

- `music`: its `music.notes` service tells of each note.
- `drums`: its `drums.names` service gives the kind of each drum.

## Services it gives

None.

## Messages it sends

None. `dance.drumPlayed` and `dance.notePlayed` are triggers, which only its own Start blocks wait for.
