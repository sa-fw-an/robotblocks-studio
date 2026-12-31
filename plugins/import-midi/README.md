# import-midi plugin

Lets Import music (the `import-song` plugin's tool) read Standard MIDI Files, `.mid` and `.midi`.
In its `start` it adds a reader with the `import-song` service's `addReader`, which adds a file
opener too, so the app's Open a file… and a file dropped on the window open MIDI files in
Import music. The window, the parts table and the writing of blocks are all `import-song`'s, the
same for every file type.

## Blocks

None. Import music's tool block is `import-song`'s.

## How the file is read

`read-midi.ts` reads the bytes without any library: the header (format 0 or 1, and ticks a quarter
note), each track, the ticks between events, running status (an event that leaves out its status
byte repeats the last one), note on and note off (a note on with velocity 0 is a note off),
program changes, and the meta events for track name, tempo, time signature and key signature.
System exclusive messages, pressure, controllers and pitch bend are read past and left out.
A last track cut short, as when a file loses its last bytes, keeps every whole event before the cut.
When that leaves no note, the file is broken.

`midi-song.ts` then turns the file into the shape every importer shares, an imported song (see
the `import-song` plugin), which writes the blocks:

- **Parts:** one for each channel of each track that plays notes, so a format 0 file, which keeps
  every channel in one track, is split by channel. A note off ends the earliest note of its key
  still sounding; a note never ended lasts to the end of its track.
- **The grid** (`grid-steps.ts`, `note-places.ts`): a MIDI file's times are played, not written, so
  each note's start and end move to a line. A part played by hand goes to the nearest 1/16 note, or
  to a triplet line (thirds of a quarter note) within 1/32 of a quarter note, and every note lasts
  at least a 1/16 note.
- **Written rhythms:** when at least 9 in 10 notes of a part start exactly on a 1/64 note or a
  triplet of 1/16 notes, a program wrote it, so its short notes and triplets are kept. A note that
  ends close to where a later one starts lasts up to it, since many files end every note early.
- **Moved notes:** groups of 5 or 7 and notes shorter than 1/64 fall between the lines, so they come
  back a little uneven. When a note starts more than 1/384 of a whole note from its line, the window
  says that notes moved.
- **Loudness:** each note's velocity (how hard its key is struck, 1 to 127) becomes its volume, to
  the nearest 10, so notes played by hand don't each get a volume block of their own. Notes that
  start together share the volume of the last one in the file.
- **Tempo, meter and key:** a file without them plays at 120 quarter notes a minute, in 4/4, in C
  major, as the MIDI rules say. Each tempo, time signature and key signature in any track becomes
  a change at its time. A key signature of more than 7 sharps or flats is left out.
- **Pitches** are spelled by the key signature, through `music.key`'s `spellPitch`: E♯ in F♯ major,
  flats in flat keys, and a minor key's leading note as a raised seventh (C♯ in D minor).
- **Instruments:** each General MIDI program (0 to 127) plays our nearest instrument, by the
  `import-song` service's `instrumentOf`. Only the first program change of a channel counts; a
  channel with none plays the piano, program 0.
- **Drums:** channel 10 is the drum part. Each General MIDI drum key plays the nearest kit sound,
  by the `import-song` service's `drumOf`.
- **Left out:** pitch bend, controllers (a channel's own volume too), and program changes
  after the first.

## Problems it says

Not a MIDI file, broken or cut short, time counted in film frames (SMPTE) instead of beats, and
several songs one after another (format 2). Each is said kindly in the window; nothing is added.
A tuned part with more than 1000 notes at once is said to be broken: each could need a Start stack
of its own, and writing them would freeze the page.

## Needs

- `import-song`: the reader is added to its window, and its General MIDI tables.

## Services it gives

None.

## Messages it sends

None.
