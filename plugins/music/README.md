# music plugin

Notes, rests, pitch, tempo, meter, key, instrument and volume. It keeps beats as exact fractions and books every note with the sound plugin. The first release has only the core set of 31 blocks; the rest come in Step 4.

## What it adds

- **Palettes:** Rhythm, Meter, Pitch, Intervals, Tone, Ornament, Volume.
- **Blocks (core set):**
  - Rhythm: `note`, `rest`, `dot`, `tie`, `note-value`.
  - Meter: `set-tempo`, `master-tempo`, `set-meter`, `on-every-beat`, `on-every-note`, `beat-count`, `notes-played`, `whole-notes-played`.
  - Pitch: `pitch`, `pitch-number`, `hertz`, `step-pitch`, `sharp`, `flat`, `current-pitch`, `pitch-as`.
  - Intervals: `set-key`, `movable-do`, `scalar-interval`.
  - Tone: `set-instrument`, `vibrato`. Ornament: `staccato`, `slur`.
  - Volume: `set-volume`, `crescendo`, `set-master-volume`.
- **Slot types:** `music.pitch` (the pitch wheel: name, sharp or flat, octave) and `music.note-value` (the note wheel: 1/1 to 1/64, plain, dotted or triplet).
- **Value type:** `music.pitch`, saved as `{ name, octave }`, like `{ name: 'sol', octave: 4 }`.
- **Settings:** tempo, meter, key, mode, instrument, pitch names (solfège or letters), A4 tuning, movable do.

## How time works

Each thread keeps its place in the music as an exact fraction of whole notes. A note's start and end in seconds are worked out fresh from the start of the current tempo stretch, so long songs never drift. The note books its sounds at its start and waits until its end.

## Known limits

- **Inside a `tie`, only the notes keep time.** A tie has to see the next note before it can join two notes, so it collects its notes first and books them when its mouth ends. While the mouth runs, the thread's time stays at the tie's start. Anything else inside the tie, like a turtle drawing or a print, happens at the tie's start, not beside the note it sits next to. Keep drawing blocks outside a tie.

## Needs

- `sound`: plays every note at its exact time.
- `stage` (optional): for staff grids, which come in Step 4.
- Beat hooks start `logic.action` stacks by name, so they need the logic plugin's actions.

## Services it gives

- `music`: lets drums add a drum to the note a thread is building, play pitches as a drum, and give a drum its own volume. Types in `services.ts`.

## Messages it sends

- `music.notePlayed`: thread, pitches, drums, instrument, start and length in seconds, whole notes played before it, note value.
- `music.tempoChanged`: thread, tempo in quarter notes per minute, and whether it is the master tempo.
- `music.meterChanged`: thread, beats per bar, beat value.
