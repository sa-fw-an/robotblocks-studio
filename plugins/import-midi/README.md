# import-midi plugin

MIDI Import: a Standard MIDI File (`.mid` or `.midi`) becomes blocks that play the same music,
one Start stack for each part, added in one edit step, so one undo takes them all back.

## Blocks

| Palette | Blocks |
|---|---|
| Tools (`tools.tools`) | `import-midi` (Start, trigger `tool`): a click opens MIDI Import |

The tool reads nothing from the block's mouth. Settings › Tools… opens it too.

## The tool

- **Choose a MIDI file** opens the browser's file picker. The file is read at once, and its parts
  are listed in a table: a box to choose each, its name (the track's name, or "Part 2"), its
  instrument (or Drums), and how many notes and blocks it makes. Every part starts chosen.
- **Add to project** adds the chosen parts as Start stacks, side by side, in one edit step. A
  part with a note held while other keys are struck again gets a stack for each voice, like
  "Piano" and "Piano 2" (see the `import-song` plugin).
- **Big files:** when the chosen parts make more than 3000 blocks, a warning gives the count, so
  you can choose fewer parts first. Adding is still allowed.
- **A file that can't be read** is said kindly in the window: not a MIDI file, broken or cut short,
  time counted in film frames (SMPTE) instead of beats, several songs one after another (format 2),
  or no notes. Nothing is added.

## How the file is read

`read-midi.ts` reads the bytes without any library: the header (format 0 or 1, and ticks a quarter
note), each track, the ticks between events, running status (an event that leaves out its status
byte repeats the last one), note on and note off (a note on with velocity 0 is a note off),
program changes, and the meta events for track name, tempo, time signature and key signature.
System exclusive messages, pressure, controllers and pitch bend are read past and left out.

`midi-song.ts` then turns the file into the shape every importer shares, an imported song (see
the `import-song` plugin), which writes the blocks:

- **Parts:** one for each channel of each track that plays notes, so a format 0 file, which keeps
  every channel in one track, is split by channel. A note off ends the earliest note of its key
  still sounding; a note never ended lasts to the end of its track.
- **The grid:** a MIDI file's times are played, not written, so each note's start and end move to
  the nearest 1/16 note. A time within 1/32 of a quarter note of a triplet line (thirds of a
  quarter note) goes to that line instead, so eighth-note triplets stay triplets, while notes
  played by hand a little early or late still go to the 1/16 grid. Every note lasts at least a
  1/16 note.
- **Tempo, meter and key:** a file without them plays at 120 quarter notes a minute, in 4/4, in C
  major, as the MIDI rules say. Each tempo, time signature and key signature in any track becomes
  a change at its time. A key signature of more than 7 sharps or flats is left out.
- **Pitches** are spelled by the key signature, through `music.key`'s `spellPitch`: E♯ in F♯ major,
  flats in flat keys, and a minor key's leading note as a raised seventh (C♯ in D minor).
- **Instruments:** each General MIDI program (0 to 127) plays our nearest instrument
  (`general-midi.ts`): an organ plays as the harmonium, a choir as a sine wave, a harp as the koto.
  Every program the MIDI exporter writes comes back as the instrument it came from. Only the first
  program change of a channel counts; a channel with none plays the piano, program 0.
- **Drums:** channel 10 is the drum part. Each General MIDI drum key plays the nearest kit sound,
  like `snare` for 38 and 40 and `hi-hat` for 42, 44 and 46. A key with no kit sound plays the
  kick.
- **Left out:** how loud each note is (velocity), pitch bend, controllers, and program changes
  after the first.

## Needs

- `tools`: the Tools palette, and `addStacksStep` to add every part in one edit step.
- `import-song`: turns the imported song into Start stacks.
- `music`, `drums`, `logic`: the blocks the stacks are made of.
- `sound`: the instrument names shown in the table (`sound.names`).

## Services it gives

None.

## Messages it sends

None.
