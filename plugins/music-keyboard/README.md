# music-keyboard plugin

The Music keyboard tool: play notes on piano keys, on the computer keys or on a MIDI keyboard,
and record them into note blocks.

## Blocks

| Palette               | Blocks                                                                     |
| --------------------- | -------------------------------------------------------------------------- |
| Tools (`tools.tools`) | `music-keyboard` (Start, trigger `tool`): a click opens the Music keyboard |

The palette gives the block ready-made (`templates.ts`): tempo 90, a 4/4 meter and the keys do to sol 4.
The tool reads the tempo and the keys, not the meter. A second one, the chromatic keyboard, holds all 13
keys from C4 to C5.

## The tool

- The blocks in the tool block's mouth pick the keys: each `music.pitch` gives a piano
  key, each `drums.play-drum` a drum key and each `music.hertz` a key at that frequency. Piano keys
  go low to high, then drum keys, then hertz keys low to high; each key shows once. So a mouth
  holding do to sol 4 shows just those five keys. Only plain slot values count: a plugged block
  gives no key. The first `music.set-instrument` in the mouth picks the instrument the keys play;
  without one they play the electronic synth. **Instrument** picks another one for the keys and the
  written blocks.
- With an empty mouth (or opened from the tools list) it shows two octaves of piano keys from
  C4. **Octave down** and **Octave up**, the − and + beside the octave number, move the piano
  keys (octaves 1 to 7), the mouth's keys too. The keys stretch to fill the window's width and
  grow taller with it; when a white key would be narrower than 1.625rem, only the keys scroll
  sideways. On a phone's sheet even a black key stays 44 px wide, so the keys scroll sooner. Keys and recorded notes are named as they are
  written, spelled for the project's key, in the person's pitch names (music's `music.key`):
  ti♭ 4 in F major, never la♯ 4. A changed key shows straight away (`listenToKeyChanges`).
- With the tool focused, the computer keys play too: A S D F G H J K L ; play the white keys
  shown, in order, and the key above and right of each (W E R T Y U I O P) plays the black key
  just after it. They go by the key's place (`event.code`), so every keyboard layout plays like a
  piano. The window gives the tool the focus when it opens, so they play at once.
- The piano keys are one Tab stop: Left, Right, Home and End move from key to key, and Enter or
  Space holds the key that has focus. A screen reader's press, which has no end, plays the key for
  one beat (`key-button.tsx`, `key-row.tsx`).
- **Add a rest**, or the computer key left of the bottom row (Z), adds a quarter rest after the notes.
- **Connect MIDI** shows only where the browser has Web MIDI (not Safari or iPad), and asks for it
  only when pressed. MIDI note 60 is C4. A refusal or no device says "No MIDI keyboard found"; plug one
  in, or press it again after a refusal. A MIDI keyboard plugged in later plays too, and one unplugged lets
  go of its keys. Once connected, it connects by itself when the tool is drawn again, as after an undo.
- A key sounds while it is held, on the mouth's instrument, in equal temperament from A4 = 440 Hz
  (the `sound` service's `holdNow`, then `releaseNow` when it is let go; each key has its own
  channel, so a chord's other keys sound on). A drum key hits its drum, which plays to its end.
  The recording times the whole press. A computer key lets go of the key it played, even after
  an octave change, and the computer keys are let go when focus leaves the tool. Every held key
  is let go when the window loses focus or is hidden, and its
  sound stops when the tool closes. Keys pressed within 100 ms of each other are one chord.
- The tempo box starts at the tempo of the first `music.set-tempo` in the mouth, else the project's (from music's `music.tempo` service). Lengths are
  read at the tempo in the box and rounded to the nearest sixteenth note, at least one; a gap of a
  sixteenth or more becomes a rest, a whole note at most.
- The recorded notes show as a table in a line: each note's keys (or "rest"), a list
  to pick its length from 1/16 to 1/1, **Split** (two equal halves; only when each half is a whole
  number of sixteenths) and **Delete**. An edit keeps the notes as shown, so notes played after it
  are added at the end. Pressing a note's keys picks it: the next key or chord played takes their
  place for the same length, Rest makes it a rest, and Escape leaves it as it is
  (`use-replace-note.ts`).
- **Play** plays the notes shown back at the tempo, booked in time with the `sound` service's
  `playPreview`. **Clear**, in the ⋯ menu, starts again.
- The window follows the tool recipe: **Play** is the main action, first, then **Make blocks**;
  the tempo, metronome, octave, Add a key and MIDI sit above the keys, and the recorded notes below them. The status
  line says how to start, the count-in, how many notes are recorded, or that they are playing. A held key and
  the recorded notes take the pitch blocks' colour. In the tools list it is under Make music.
- The notes shown, the keys added, the tempo and the picked instrument are kept in the project for the tool block
  (`toolWindow.saveWork`, `saved-notes.ts`). Closing the tool and opening it again from the same
  block brings them back, and Undo takes a change back.
- **Make blocks** writes `music.set-tempo` at the tempo, then a `music.note` for each note shown,
  with its keys' blocks (pitches, `music.hertz` or `drums.play-drum`) or a `music.rest`, in
  one edit step: one undo takes it back. While those blocks are still in the program, the button is
  **Update blocks** and writes the edited notes over them. When the mouth names an instrument or one is picked, the notes go inside
  a `music.set-instrument` of it, so they play as the keys did. Pitches are written in letters
  spelled for the project's key setting, through music's `music.key` service: B♭ in F major, not A♯. A letter sounds the
  same with movable do on or off, so the blocks play the keys as pressed. The new stack can go
  anywhere, so the key setting is the only key the tool can know.
- **Add a key** opens a small form to add a key the mouth doesn't hold: a piano key (a pitch name
  and an octave), a key at a frequency in hertz, or a drum (only when the `sound` service lists
  `drums.*` instruments). An added piano key takes its place low to high among the piano keys
  shown; an added hertz or drum key goes after the mouth's own. The added keys are kept with the
  notes for the tool block (below), so they come back when it opens again; they are not written
  into the mouth.
- **Metronome** is a toggle. Turning it on counts in 3, 2, 1 (lower clicks, and "Recording starts
  in 3" in the status line, which screen readers say), then clicks on each beat at the tempo in
  the box until it is turned off or the tool closes. The clicks are booked on the sound clock with
  `playPreview`, 16 beats at a time, each lot booked a second before the last one ends. Keys are recorded all
  the time, with or without it.
- Each recorded note's **Add** puts a copy of the note just after it, to change from there.

## Needs

- `tools`: the Tool blocks palette and the `tools` service, to read the setup and write blocks.
- `music`: the blocks it writes, `music.pitches` to read the setup, and `music.key` to spell and name pitches.
- `sound`: plays the keys, and names the instruments (`sound.names`).
- `drums` (optional): the drum keys, their names (`drums.names`) and `drums.play-drum` blocks. With it off, drum keys are left out.

## Services it gives

None.

## Messages it sends

None.
