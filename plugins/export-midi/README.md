# export-midi plugin

Adds "MIDI file" to Export…: a Standard MIDI File (`.mid`) of what the program plays, for other
music programs. It is written by our own small code, with no library.

## How it works

- It asks for a headless render of the project (up to 10 minutes; a `forever` program is cut
  there), then writes the file from that one render, so it matches live play.
- Notes come from the render's `sound.note` and `sound.hit` bookings, at their exact run times.
- Tempo and meter come from the render's `music.tempoChanged` and `music.meterChanged` messages.
  The first track holds them. The run starts at the project's music tempo and meter settings, or
  90 quarter notes a minute in 4/4.
- Each channel of the sound service (one thread playing one instrument) is one track. Tuned
  tracks get MIDI channels 1 to 9 and 11 to 16 in turn, sharing them after 15 tracks. Hits play
  on the drum channel, 10.
- Each instrument plays as a General MIDI program, and each drum as a General MIDI drum key, from
  v3's tables (`musicutils-constants.js`), in `general-midi.ts`.
- A pitch between two MIDI keys plays the nearest key with a pitch bend (07 §13.2). Bends assume
  General MIDI's range of 2 semitones each way, and a bend belongs to the whole channel. So
  notes of one track that sound at the same time but need different bends share the newest
  bend, and tracks that share a channel after 15 tracks share their bends too.
- Volume 1 to 100 becomes velocity 1 to 127. A sound at volume 0 is left out, since velocity 0
  would mean "note off". 480 ticks make a quarter note, as in v3.

## Needs

- `music`: its messages give the tempo and meter. Notes come from the `sound` bookings it makes.

## Services it gives

None.

## Messages it sends

None.
