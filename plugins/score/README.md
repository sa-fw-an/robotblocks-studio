# score plugin

Reads the notes a project plays as sheet music, so the LilyPond, ABC and MusicXML exporters write
the same score. It adds one block, `record-notation`, and nothing on screen.

## How it reads a render

- It takes one headless render: the `music.notePlayed` messages for what played and the hertz
  each pitch sounded at, the `sound.note` bookings for the volume, and `run.threadStarted` for
  each thread's name.
- A note with `isSilent` (from a muted or soloed-out stack) is left out, so sheet music follows
  what you hear, like the MIDI and WAV exports.
- Each thread gives up to three parts: one for its pitches, one for its drum kit, and one for its
  other sounds (the percussion line). A thread that played no notes gives none.
- A pitch part's clef comes from its pitches: when their average is E2 or lower it is a bass clef
  an octave down (`bass-8vb`), when A5 or higher a treble clef an octave up (`treble-8va`);
  otherwise an average octave of 3 or lower is the bass clef, and higher the treble clef. The
  pitches stay as they sound; each exporter writes the clef its own way.
- A pitch keeps its name (`sol 4` is G4, `mi♭ 5` is E♭5) when the name matches what sounded.
  Otherwise, as with movable do or a ratio, it is named from its hertz, with flats in a flat key.
- A pitch half a cent or more from the nearest key is written at that key. The score's `rounded`
  list has one line for each such pitch, by its hertz, with how many cents it is off, in the
  language shown (`rounded-pitches.ts`). When there are any, `read` shows one warning that the
  exported file lists them.
- A render with no notes is nothing to save: `read` warns so and gives undefined, and the sheet
  music exporters save no file.
- A note value whose bottom has an odd part is in a tuplet: 1/12 is a triplet eighth. Tuplet notes
  group until they add up to a plain value, and stay whole in the bar they start in.
- Eighths and shorter side by side in one beat share a beam (`canJoinBeam`, `beam-groups.ts`), as does
  a whole tuplet. 6, 9, 12 or 15 beats join in threes. Beats shorter than a
  quarter join too: 3/8 whole, 4/8 as 2+2, 5/8 as 3+2, 7/8 as 2+2+3.
- A note that crosses a bar line is split there and tied. A length no single note head can show,
  like 5/16, becomes tied note heads. Rests are never tied.
- A pitch a tie held on from the chord before (music's `heldHz`) is tied on its own: the chord
  before ties only that pitch (`tiedPitches`, its places in `pitches`), and the other pitches
  are struck fresh.
- A part starts with the key, meter and tempo its thread set before its first note
  (`music.keyChanged`, `music.meterChanged`, `music.tempoChanged`), else the project's starting
  music from `music.settings` (the project's settings, else the preset's, else music's
  defaults), as Play starts.
  The score's tempo is the first part's.
- A `wait` in seconds is a rest, though the music doesn't count it: in a project with a `wait` block, any
  silence between two notes of a thread that the music doesn't count is written. Its length is
  worked out at the speed of the note before it, and rests are kept to the nearest sixteenth note,
  counted over all the waits so far (`waits.ts`). The Live score writes the same rests. A wait
  after the last note, and one shorter than a thirty-second note, is not written.
- A stack that starts after the first one, as on a broadcast, rests until its place in the first
  one's music, to the nearest sixteenth note (`late-start.ts`). It shares the first one's pickup.
  The Live score counts each turtle's bars from its own first note instead.
- A key past seven sharps or flats is written as the key that sounds the same, tonic and
  signature both: G♯ major is A♭ major with four flats, D♭ minor is C♯ minor (`key-signature.ts`).
- A key, meter or tempo change later on is written just before the next note, and only when it
  changes something. A meter change starts a new bar, even when the bar before it is not full.
  A meter no sheet music can show, like 7 beats of 1/997, is left out (`canWriteMeter`).
- A note is written for at most 1000 whole notes, and a part for about 20,000 bars, so a slip like
  a note of 100000 can't fill the computer's memory.
- Each part has its own thread's bars. A caller can ask for `shared` bars instead, as MusicXML needs: when the
  threads' meters or pickups differ, every part is written in the first thread's bars (`shared-bars.ts`).
- A pickup is the stack's first `music.pickup` block's typed length. It makes the first bar
  short: LilyPond writes `\partial`, MusicXML marks bar 0 implicit, and ABC just writes the short
  bar. A pickup as long as a bar is ignored.
- Markings come from `music.notePlayed` and, for the volume, from the `sound.note` bookings.
  Staccato and accent go on each note inside `staccato` and `accent`. A slur runs from the first
  to the last note inside `slur`, a hairpin from the first to the last inside `crescendo` or
  `decrescendo`; one note alone gets neither. A dynamic mark (`ppp` to `fff`, each an eighth of
  the volume range, so the starting 50 is `mf`) is written where the volume moves to another
  mark, outside hairpins and accents. Drum parts get no markings.
- **Lyrics** (`lyrics.ts`): the words typed in a `logic.print` block inside a note are sung on it,
  as Phrase Maker and Import music write them; a second print block is the second verse. A `-` at
  the end says the word goes on in the next note. A print block with a block plugged in only shows
  a value, and `...` means no words, so neither is written. A note a tie joined takes the words of
  its first note with any. Drum parts get no lyrics.
- Rests side by side join into one silence, so a drum part writes a half rest, not two quarter
  rests. Tuplet rests stay in their tuplet.
- A rest is split so it never hides a beat: each piece starts on a multiple of its own value, with
  no dots, so in 4/4 a rest from beat 2 to the end is a quarter rest and a half rest. In a
  compound meter (6/8, 9/8, 12/8, 6/4…) the beat is dotted: a whole beat of rest is one dotted
  rest (a dotted quarter rest in 6/8), the two halves of a 12/8 bar may each be a dotted half
  rest, and a part of a beat is split inside that beat by the same rule, so its last two eighths
  are two eighth rests (Gould, "Behind Bars"). A rest
  filling a whole bar is one whole-bar rest in any meter (`R1*3/4` in LilyPond, a measure rest
  in MusicXML, `Z` in ABC).
- Drums follow the standard drum key. The drums plugin says where each sound of the kit goes on
  the five-line drum kit staff, and `score-drum.ts` writes it there. Every other sound (like the
  taiko, the gong, the effects and the noises) goes on a one-line staff, the percussion line, named
  in words where the sound changes. Each drum carries its name in the language shown, its LilyPond
  drum name, and its General MIDI drum key (a sound without one plays as the bass drum, 36).
- **General MIDI** numbers come from the sounds' own plugins: each instrument's programs (counted
  from 0, as a file writes them) from `sound.names`, and each drum's keys from `drums.names`. A
  file gets the number a sound `writes`; a number reads back as the one sound that `reads` it, or
  as the piano or the kick when none does (`general-midi.ts`). So every instrument and drum with a
  General MIDI sound of its own comes back as itself (but the sawtooth, which shares 81 with the
  default electronic synth, reads back as that), and one without, like the mandolin or the taiko,
  writes its nearest (acoustic guitar, low floor tom).

## Known limits

- Swing and harmonics get no markings.
- A note from `note-seconds` has a length in seconds and no note value, so sheet music leaves it out.
- Notes inside notes are not written as separate voices. A drum an action plays on every note is written at its
  note, but a pitch played over another pitch by such an action is written after it.

## Blocks

| Palette | Blocks |
|---|---|
| Extras (`logic.extras`) | `record-notation` (Command): from here on, the notes its stack plays are recorded for the save blocks. |

Without a `record-notation` block, the save blocks of the exporters write every note the run
played before them. Once any stack runs one, they write only recorded notes: those its stack
played at or after it (`heard-run.ts`). An unrecorded note before a recorded one leaves a rest.

## Needs

- `sound`: each instrument's General MIDI programs, through `sound.names`.
- `music`: the score is made from music's messages, and starts at `music.settings`.
- `logic`: the record notation block sits in its Extras palette.
- `drums` (optional): each drum's name, staff place and General MIDI keys, through `drums.names`.
  Without it, no drum plays.

## Services it gives

- `score`: `read(project, ctx)` renders the project for an exporter (a `forever` program is cut
  at 10 minutes) and gives the score, and `placeDrum(instrument)` gives how a drum
  is written (its name, place, head, staff and General MIDI key), for the Live score.
  `writeHeard(notes, pickup)` writes the notes one thread played so far, as the Live
  score heard them, by the same rules as `read`: its pitches, drum kit and percussion line as
  parts, each written note keeping its run time in seconds and the blocks that played it
  (`source`), so a note split into tied heads gives each head its share. `readChange(message)` reads
  the key, meter and tempo changes those notes come with. `pickupOf(project,
stack)` gives the stack's pickup for it, as `read` finds it. `meterNumbers(meter)` gives a time
  signature's numbers (2 beats of 3/8 is 6/8), as every meter in a score has them, for the MIDI exporter.
  `hasLyrics(project)` says whether any note has words, and `readSungNotes(readProject)` reads a
  run's messages, live or rendered, and gives each played note with its time, its words by the rule
  above and whether it starts a bar, for the Sing-along tool (`sung-notes.ts`). It keeps the words
  of a muted stack, so people can sing its part.
  `keySignature(tonic, mode)` gives
  a key's sharps or flats, for the MIDI exporter. `programOf(instrument)` gives the General MIDI
  program the MIDI exporter writes; `instrumentOf(program)`, `drumOf(key)` and
  `drumOfKeyAt(key, placed)` read one back, for Import music.
  `readWhenHeard(runTime, use)` waits until the live run is heard at that run time, then reads the
  notes played before it as a score and hands it to `use`, for the save blocks of the exporters;
  it keeps the live run's messages for this (`heard-run.ts`). Types in `services.ts`.

## Messages it sends

- `score.recordingStarted` `{ thread }`: a record notation block ran in this thread.
