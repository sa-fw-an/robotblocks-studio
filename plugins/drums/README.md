# drums plugin

Drums and sound effects that play in time with the notes. The kit plays recordings, as MP3
files in `samples/`.

## Blocks

| Palette | Blocks |
|---|---|
| Drum | `play-drum`, `set-drum` (Holder), `play-effect`, `play-noise`, `set-drum-volume`, `map-pitch-to-drum` (Holder), `fixed-drum` (Value) |

The Rhythm palette (`music.rhythm`) also shows a `music.note` of 1/4 holding `play-drum`.

- `play-drum`, `play-effect` and `play-noise` ask `music` to add the sound to the note being
  built. Outside a note it plays as a 1/4 note (a "belongs inside a note" hint shows).
- `play-noise` has a dropdown slot `noise`: `white-noise`, `pink-noise` or `brown-noise`. Noise
  lasts the whole length of the note.
- `set-drum` makes every pitch inside its mouth play the drum instead, then puts back what was
  there before. The palette shows it holding a `music.rhythm` of one whole note.
- `map-pitch-to-drum` plays nothing itself. From then on, for the rest of the thread, every pitch
  that its mouth names plays its drum instead, wherever it comes: map sol 4 to the kick, and every
  later sol 4 is a kick. A `music.hertz` maps, and plays the drum, by its nearest pitch. A `set-drum` around a pitch still wins. The palette shows it holding
  sol 4. The table lives in music's thread memory, set through the `music` service.
- `set-drum-volume` (slots `drum` and `volume`, 0 to 100) makes that drum play at that volume from
  here on in this thread, also when pitches play as it. Other drums keep the note's volume. The
  volume lives in music's thread memory, set through the `music` service.
- `fixed-drum` gives the drum picked in its slot `value`, to plug into another block's drum slot.

## The kit

Each sound is added to the `sound` service in `start`, by full name, like `drums.kick`.

- Drums: `kick`, `heavy-kick`, `snare`, `hard-snare`, `soft-snare`, `snare-roll`, `tom`,
  `high-tom`, `mid-tom`, `low-tom`, `floor-tom`, `bass-drum`, `cup-drum`, `darbuka-drum`, `taiko`.
- Bells: `hi-hat`, `closed-hi-hat`, `open-hi-hat`, `pedal-hi-hat`, `ride-bell`, `cow-bell`,
  `high-cow-bell`, `triangle-bell`, `finger-cymbals`, `chime`, `gong`.
- Sound effects: `clang`, `crash`, `bottle`, `clap`, `slap`, `splash`, `bubbles`, `raindrop`.
- Animals, a family of their own: `cat`, `cricket`, `dog`, `duck`.
- Each kit sound is an unpitched sample: it plays as recorded, to its end, however short the note.
  Its file loads only when a project or the picker first needs it.
- Most have a default volume: volume 50 plays the kick at 100 and the gong at 70. One without, like
  `snare` or `cat`, plays at 50.
- Where each recording came from, and its licence, is in the "Sounds" section of `NOTICE.md` at
  the root of the repo.
- A recording that fails to load plays the sound plugin's simple synth instead.
- Noises, for `play-noise`: `white-noise`, `pink-noise`, `brown-noise`. They are added as
  `drums.white-noise` and so on, but a `drums.drum` slot can't name them.

## Slot types

- `drums.drum` holds a kit sound's id as text, like `kick`. A name is found whatever its case
  and spaces: ` Floor Tom ` plays `floor-tom`, also when a Value block gives it. Its picker is a wheel with drums or
  bells on the inner ring, then the sounds of that family. When the slot's `pickerOptions` is
  `{ list: 'effects' }`, the inner ring is sound effects or animals instead. Picking a sound
  plays it.

## Needs

- `sound`: plays every hit at its exact time.
- `music`: a drum plays for the length of the note it sits in.

## On sheet music

Each drum kit sound has its place on a five-line staff in `kit.ts`, by the standard drum key (the
Percussive Arts Society's, as Gould's "Behind Bars" gives it): pedal hi-hat × on D4 (below the
staff), kick, heavy kick and bass drum F4 (bottom space), floor tom A4, low tom B4, snare and its
hard, soft and roll kinds C5, clap × on C5, tom and mid tom D5, high tom E5, cowbell and high
cowbell a triangle on E5, ride bell a diamond on F5, hi-hat and its closed and open kinds × on G5,
crash × on A5, splash a diamond on B5. The other sounds go on the percussion line.

## Add a sound to the kit

1. Put its recording in `samples/`, named after its id, like `kick.mp3`, and its source in `NOTICE.md`.
2. Add it to a list in `kit.ts`, and its words to `sounds` in `text/`.
3. For a drum kit sound, give its `place`: its line or space, its head and its LilyPond drum name.
   `reads` says which notes there an imported file plays as it: `any-head`, or `own-head` when
   another sound at the place reads the rest. Leave `reads` out when another sound is written the
   same and plays instead. Without a `place` it goes on the percussion line.
4. Give its `midi`: the General MIDI drum key a file gets (`writes`), and the keys that play it
   when a file is imported (`reads`). Two sounds may write one key, but only one reads it.

## Run hooks

- `prepare`: loads every kit sound typed into a `drums.drum` slot, and every noise picked in a
  dropdown slot, with `sound.load()`.

## Services it gives

- `drums.names`: `nameOf(instrument)` gives a kit sound's or noise's words in the language shown, the same the drum wheel and the noise dropdown show (`drums.snare` is "snare drum"). Any other name comes back as it is. The score plugin uses it to name drums for the Live score and the sheet music exporters. `kindOf(instrument)` gives the kind of drum a sound is, so the dance plugin's `when-drum-plays` finds every snare: `kick`, `snare`, `clap`, `hi-hat`, `tom` or `bell`, or nothing for the rest, like the taiko. `listWritten()` gives how sheet music and MIDI files write each sound of the kit, for the score plugin and Import Music. Types in `services.ts`.

## Messages it sends

None.
