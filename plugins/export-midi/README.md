# export-midi plugin

Adds "MIDI file" to Export…: a Standard MIDI File (`.mid`) of what the program plays, for other
music programs.

## How it works

- It asks for a headless render of the project (up to 10 minutes; a `forever` program is cut
  there), then writes the file from that one render, so it matches live play.
- Notes come from the render's `sound.note` and `sound.hit` bookings, at their exact run times.
- The project's groove is in those times and volumes, so the file swings as the song does. Its beats and tempo stay even.
- A muted or soloed-out stack is left out, as in every export: exports follow what you hear.
- A project with no note or drum MIDI can write (none played, or each at volume 0 or out of
  MIDI's range) makes no file: a warning says there is nothing to save.
- MIDI's highest note is G9. A warning says how many higher notes were left out.
- Tempo and meter come from the render's `music.tempoChanged` and `music.meterChanged` messages,
  the meter's numbers by the score service's `meterNumbers`.
  The first track holds them. The run starts at the project's starting tempo and meter, from
  `music.settings`, as Play starts: 90 quarter notes a minute in 4/4 unless changed.
- Keys come from the project's starting key (`music.settings`) and the render's `music.keyChanged` messages,
  as key signatures in the first track. The score service gives each key's sharps or flats.
  MIDI knows only major and minor, so another mode keeps its signature and is called major.
- Each channel of the sound service (one thread playing one instrument) is one track,
  named after its thread's Start block (a meta track name event, in UTF-8). Tuned
  tracks get MIDI channels 1 to 9 and 11 to 16 in turn, sharing them after 15 tracks. Hits play
  on the drum channel, 10.
- Each instrument plays as the General MIDI program, and each drum as the General MIDI drum key,
  the score service gives from its one table, so a file this writes reads back as the same sounds.
- A pitch between two MIDI keys plays the nearest key with a pitch bend. A bend moves every note its
  channel is sounding, so notes of one track that overlap with different bends, like a chord in just
  intonation, go on different channels. The track takes them from the channels no other track has,
  and starts each with the same instrument, volume and bend range (2 semitones each way). Import
  music reads each channel as a part of its own.
- There are 15 channels for tuned notes. When a track needs more than are left, a note with no channel
  takes the closest bend its track has, a little out of tune, and the notes already sounding stay in
  tune. Tracks that share a channel after 15 tracks share their bends too.
- A MIDI file has no mixer, so a stack or song turned down in the Mixer is written with softer notes:
  at 50, half the velocity.
- Volume 1 to 100 becomes velocity 1 to 127. A sound at volume 0 is left out, since velocity 0
  would mean "note off". 480 ticks make a quarter note.

## Needs

- `music`: its messages give the tempo, meter and key, and `music.settings` where they start.
  Notes come from the `sound` bookings it makes.
- `score`: `keySignature(tonic, mode)` gives a key's sharps or flats, `placeDrum(instrument)`
  a drum's General MIDI key, and `programOf(instrument)` an instrument's General MIDI program.

## Services it gives

None.

## Messages it sends

None.
