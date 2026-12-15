# music plugin

Notes, rests, pitch, tempo, meter, key, instrument and volume. It keeps beats as exact fractions and books every note with the sound plugin. The first release has the core set of 31 blocks; Step 4 adds the rest. It knows many modes, chords, temperaments, key spellings and pitch names; where a rule is not obvious, the block's comment says why.

## What it adds

- **Palettes:** Rhythm, Meter, Pitch, Intervals, Tone, Ornament, Volume.
- **Blocks (core set):**
  - Rhythm: `note`, `rest`, `dot`, `tie`, `note-value`.
  - Meter: `set-tempo`, `master-tempo`, `set-meter`, `on-every-beat`, `on-every-note`, `beat-count`, `notes-played`, `whole-notes-played`.
  - Pitch: `pitch`, `pitch-number`, `hertz`, `step-pitch`, `sharp`, `flat`, `current-pitch`, `pitch-as`.
  - Intervals: `set-key`, `movable-do`, `scalar-interval`.
- **Blocks (Step 4, pitch and tuning):**
  - Pitch: `scale-degree`, `nth-modal-pitch`, `accidental`, `transpose`, `scalar-transpose`, `ratio-transpose`, `set-octave`, `invert`, `set-pitch-number-offset`, values `number-to-pitch`, `number-to-octave`, `y-to-pitch`, `pitch-to-hertz`, `delta-pitch`, `scalar-delta-pitch`, `consonant-step-up`, `consonant-step-down`.
  - Intervals: `define-mode`, `semitone-interval`, `ratio-interval`, `chord`, `arpeggio`, `set-temperament`, values `doubly`, `interval-name`, `key`, `current-mode`, `mode-length`, `interval-number`, `current-interval`, `measure-semitones`, `measure-scalar`, `temperament-length`.
  - Tone: `set-instrument`, `vibrato`. Ornament: `staccato`, `slur`.
  - Volume: `set-volume`, `crescendo`, `decrescendo`, `set-master-volume`.
- **Blocks (Step 4, Rhythm, Ornament and Tone):**
  - Rhythm: `multiply-note-value`, `swing`, `tuplet`, `simple-tuplet`, `rhythm`, `skip-notes`, `backward`, `duplicate`, `note-seconds`, `wait-beats`.
  - Ornament: `neighbour`, `semitone-neighbour`, `glide`, `staccato-factor`, `slur-factor`.
  - Tone: `set-default-instrument`, `harmonic`, `tremolo`, `chorus`, `phaser`, `distortion`.
- **Blocks (Step 4, Meter and Volume):**
  - Meter: `pickup`, `tempo-for`, `on-strong-beat`, `on-weak-beat`, `free-time`, values `bar-count`, `tempo`, `beat-factor`, `current-meter`.
  - Volume: `accent`, `set-instrument-volume`, `set-pan`, values `volume`, `instrument-volume`. `set-instrument-volume` only sets that instrument's volume: it never changes which instrument plays.
- **Blocks (Step 6):**
  - Pitch: value `random-solfege` (a random solfège name between two; sol to re goes on into the next octave).
  - Pitch: `show-staff` (staff grids: treble, grand staff, mezzo-soprano, alto, tenor, bass).
- **Slot types:** `music.pitch` (the pitch wheel: name, sharp or flat, octave) and `music.note-value` (the note wheel: 1/1 to 1/64, plain, dotted or triplet).
- **Value type:** `music.pitch`, saved as `{ name, octave }`, like `{ name: 'sol', octave: 4 }`.
- **Settings:** tempo, meter, key (18 keys), mode (45 modes, from major to the pentatonics), instrument, pitch names (solfège, letters or East Indian), A4 tuning, movable do, temperament, custom temperament (ratios like `1/1 9/8 5/4`), custom octave (the ratio the custom temperament repeats at, `2/1` unless changed).
- **Status:** each thread's `tempo`, `meter`, `key`, `instrument`, `volume`, `wholeNotesPlayed`, `beat`, `bar`, `lastPitch` and `sounding` are listed in `showInStatus`, so the Status tool reads them. `beat` and `bar` are where the latest note or rest started, counted as `beat-count` and `bar-count` count them (beat 1 of bar 1 before the first note). `sounding` is the note sounding now, null between notes: each pitch as its nearest semitone above C0, worked out from its hertz with the project's A4, the run time the note started (`since`), and the pitches the thread sounded right before it (`before`, empty after a rest or a wait): the Status tool shows it only in its Harmony row, which hears every thread at one moment.
- **Block menu items:** **Mute** and **Solo** on a `logic.start` block, each ticked while it is on. A muted Start's notes and drums make no sound. While any Start is soloed, only the soloed Starts sound; a `when I receive` or sensor stack keeps sounding. A listen action and an `on-every-beat` helper follow the Start they run for. Drawing, logic and `music.notePlayed` carry on; the message then has `isSilent: true`, and every export leaves those notes out, so exports follow what you hear. The choice is saved as music's plugin data, `{ muted, soloed }`, two lists of Start block ids, and is read at each note, so it changes a stack that is playing.
- **Upgrades:** version 2 turns an old `tuplet` (notes in the time of) into `multiply-note-value`, which is what it did.

## How tuning works

Every pitch is turned into hertz with the thread's temperament:

- **Equal** (12, 5, 7, 17, 19 or 31 steps) keeps A4 at the A4 setting. Each note name's step is its fifths above C times the temperament's own fifth (7 of 12, 10 of 17, 11 of 19, 18 of 31), so 19 steps tell C♯ (1 step) from D♭ (2), and 31 steps put C♯ 2 steps up. `invert` (even and odd) mirrors by these steps too, so in 19 steps C♯ around C is C♭.
- **Just intonation, Pythagorean and the two meantones** (1/3 comma with 19 notes, 1/4 comma with 21) tune each note by its interval above the base pitch (C4 unless `set-temperament` picks another). Pythagorean and the meantones build every interval from their own fifth (3/2, or narrowed by a third or a quarter of a syntonic comma); just intonation uses five-limit ratios, with C♯ 25/24 and D♭ 16/15. Each tuning follows its own definition. The base pitch takes its hertz from its ratio above C, counted from A, so C4 is 264 Hz in just intonation.
- **Our 12-step quarter-comma meantone and custom ratios** count steps from the base pitch, which keeps its equal-temperament hertz, and play each pitch at its nearest step. In a custom temperament with any number of steps other than 12 (like 7 or 24), pitch numbers count its own steps instead of semitones, so 24 steps give 24 pitch numbers to the octave. `pitch-number`, `number-to-pitch`, `number-to-octave`, `pitch-as` (pitch number) and another thread's `readPlayed` all count them the same way. Those steps have no names, so a pitch number plays the step's hertz, `number-to-pitch` gives hertz, and the note is shown in hertz. Inside `define-mode` the pitches still count in semitones, so pitch numbers 0 to 6 make a mode of 7 semitones.
- **`transpose` by part of a semitone**, like 0.5 for a quarter tone, moves the pitch by the whole semitones and multiplies its hertz by the rest, so the note is named by its cents. Its intervals move by the same part, for a pitch given in hertz too. An `invert` around it mirrors the part of a semitone too.
- **The custom temperament repeats at the custom octave** (the octave space): each octave up multiplies by it. With `3/1`, C5 is three times C4 and C3 a third of it. Its ratios must all be below it. Every other temperament repeats at 2/1. A project that never sets it keeps 2/1.

Pitches are spelled by the key. A note of a seven-note scale keeps the letter the scale gives it, so F♯ major has E♯ and D harmonic minor C♯. Any other pitch follows the key signature, counted in fifths from the tonic and mode: sharp keys use sharps, flat keys flats, and keys with neither (like C major) sharps, except that a pitch number uses flats. Harmonic and melodic minor keep the natural minor's signature; other modes take their tonic's minor signature when they have a minor third and no major one, else its major's. Chord notes are spelled by their interval above the root (C minor has E♭), and `sharp`, `flat` and `accidental` put their sign on the pitch's own letter (sharp mi is mi♯). With movable do, each church mode's tonic takes its own syllable, la in minor, and do sits in the same octave as in the major key with the same notes.

## How time works

Each thread keeps its place in the music as an exact fraction of whole notes. A note's start and end in seconds are worked out fresh from the start of the current tempo stretch, so long songs never drift. The note books its sounds at its start and waits until its end.

A `tie` joins back-to-back notes with the same pitches into one long note. When back-to-back chords share only some pitches, it ties each pitch on its own: a shared pitch is struck once and held, sounding like the note that struck it, and the other pitches start fresh. Each chord is still told as its own note.

Holders that change note lengths (`dot`, `multiply-note-value`) multiply one exact length factor. Dots inside dots add up. A `tuplet` collects the notes inside, like a tie, then fits them all into its one value, each keeping its share, still exact. `swing` changes each pair of notes of one value, and the pair keeps its length. Its amount must be less than that value, or the block stops with an error. A `note-seconds` lasts a number of seconds, not a note value, so it leaves the place in the music where it was, like a wait in seconds; the next note starts a new tempo stretch.

A `pickup` is music before bar 1. Beats and bars count from its end: `beat-count` and `bar-count` give 0 while it plays. `on-strong-beat` and `on-weak-beat` are checked where a note starts, with the beat in fractions: a weak beat is any note start after beat 1 that isn't a strong beat. Until `on-strong-beat` names some, beat 1 is strong, and beat 3 of 4; a meter of 6, 9 or 12 is compound, strong every third pulse. `on-every-beat` starts on every beat inside the notes, at exact beat times. `free-time` only runs its blocks, since lost time is never caught up.

## Known limits

- **Inside a `tie` or a `tuplet`, only the notes keep time.** Each has to see all its notes before it can join or fit them, so it collects its notes first and books them when its mouth ends. While the mouth runs, the thread's time stays at the start. Anything else inside, like a turtle drawing or a print, happens at the start, not beside the note it sits next to. Keep drawing blocks outside a tie or tuplet.
- **`backward` turns over only the blocks directly inside it.** A `repeat` inside runs its own blocks forwards.
- **Mute and Solo silence only notes, drums and media's `speak`.** A sound file played by the media plugin still sounds. Paste, duplicate and merge don't carry a Start's mute or solo to the new blocks. The Start shows no sign that it is muted or soloed: only the ticks in its menu do.
- **`note-seconds` is not changed by the rhythm Holders** (`skip-notes`, `neighbour`, dots and tuplets). It always plays once, for its seconds.

## Staff grids

`show-staff` draws a staff picture behind the drawing, rebuilt as data the stage paints (`staff-grid.ts`): light guide lines, the five staff lines (ten for the grand staff), clef shapes (`staff-clefs.ts`), each line and space's letter by the left edge and its height by the right edge, then the key signature of the thread's key when the block runs. C4 is at y 0 and each line or space is 12.5 higher, as `y-to-pitch` reads it. The key signature is the key's sharps or flats counted in fifths, so harmonic minor shows the natural minor's signature; the signs go in the usual order and at fixed heights for each clef. The grid keeps black, grey and white in every theme, since it is part of the drawing. Like the stage's own grids, it is in the PNG export and left out of the SVG export.

## Needs

- `sound`: plays every note at its exact time.
- `stage` (optional): `show-staff` shows its staff grid through the stage's `stage.grids` service. Without the stage, the block stops with an error.
- Beat hooks start `logic.action` stacks by name, so they need the logic plugin's actions.

## Services it gives

- `music`: lets drums add a drum to the note a thread is building, play pitches as a drum, map pitches to a drum for the rest of the thread (`mapPitchesToDrum`: the pitches in the block's mouth, hertz by their nearest pitch, are mapped, not played, and kept by semitone in the thread's memory, so each later pitch on one of them plays the drum unless a `set-drum` is around it), and give a drum its own volume; lets ensemble read what another running thread has played (`readPlayed`); lets media's `speak` keep quiet in a stack Mute or Solo silences (`isSilent`). Types in `services.ts`.
- `music.tuning`: lets a tool list the temperaments, read each one's ratios (just and Pythagorean also as fractions, like `3/2`) and the hertz its base pitch plays at (with the project's A4 setting, as a note plays it), and change the custom temperament and its octave (two project settings) with `setSetting` changes in its own edit step. The octave's change is only made when it changes.
- `music.pitches`: reads a pitch saved in a tool's blocks, like `sol 4`, `fa#` or `Bb`, as semitones above C0 (fixed do), and gives the hertz a tool previews it at (equal temperament, A4 at 440 Hz). Every tool reads pitch names this one way.
- `music.modes`: lists the modes, by music's names, with the semitones above the tonic of each note, so the Mode wheel loads the same modes `set-key` knows.
- `music.key`: names the first notes of the project's key and mode (the key and mode settings), going up from the tonic in octave 4, in fixed-do solfège as a pitch slot saves them, so the Lego Scanner's rows follow the key. Fixed do even with movable do on, because a tool hears solfège as fixed do (`music.pitches`). It also spells any pitch for a key a tool names (`spellPitch`), by the same rules as the pitch blocks, so Import Music writes E♯ in F♯ major. With fixed do, a minor key spells its raised seventh, the leading note, by the seventh's letter, as harmonic minor does: C♯ in D minor, not D♭. And it spells a tool's pitch in letters for the project's key and mode (`spellInProjectKey`), like B♭ in F major: a letter sounds the same with movable do on or off, so the blocks a tool writes play what it previewed. It also gives the words a tool shows for that pitch (`pitchWordsInProjectKey`), spelled the same way, in the person's pitch-names setting: B♭ 4, ti♭ 4 or ni♭ 4 in F major, solfège as fixed do. An open tool listens for project changes (`listenToKeyChanges`) and draws its pitch names again when `spellingNow`, the twelve names of octave 4 as it shows them, changes: a new key shows straight away. Music works the twelve names out again only when the project or the pitch-names setting changes. A tool view can't hear messages itself, so music hears `program.changed` for it.
- `music.tempo`: tells a tool the project's starting tempo (the tempo setting), so its preview plays at the project's tempo.
- `music.settings`: gives the project's starting music (`startingMusic`): tempo, meter, key and mode, and A4, each read as a note reads it, so the project's setting, else the preset's, else the default. Sheet music and the MIDI export start where Play starts.
- `music.words`: shows a pitch a tool spelled itself, like `{ name: 'Bb', octave: 4 }`, in the person's pitch-names setting (`pitchWords`): B♭ 4, ti♭ 4 or ni♭ 4. The Status tool's Harmony row names its chords with it.
- `music.notes`: lets another plugin hear each note that sounds (with a pitch or a drum) as music books it, with the ctx of the block that played it and the run time it starts, like the turtle swelling on the stage as it plays. A headless render sends its messages to no listener, so a plugin that books pictures for notes, which exports must show too, hears them here instead of through `music.notePlayed`. It also says whether a thread is running the blocks inside a note (`isBuilding`), and tells listeners each note's start and end once it is planned, sounding or not, right after its note hearers (`listenToTimes`); an arpeggio tells its times once, from its first part's start to its last part's end, so the turtle can draw the moves made inside a note across the note. Inside a `tie` or `tuplet` a thread is never building, since those notes are only collected, nor inside `define-mode` or `map-pitch-to-drum`, which play no note.

## Messages it sends

- `music.notePlayed`: thread, pitches, drums, instrument, start and length in seconds, whole notes played before it, note value, `block` (the note block), `pitchBlocks` and `drumBlocks` (the block that gave each pitch and drum, in the same order), and `hz` (how high each pitch really sounds, in the order of `pitches`). Only for sheet music, and only when the note has them: `articulation` (`staccato` or `slur`), `hairpin` (`crescendo` or `decrescendo`), `isAccented`, and `heldHz` (inside a tie, the hertz of the pitches held on from the note before, not struck again, so sheet music ties them). Only for a note a tie joined from several: `tiedPitchBlocks` (for each pitch, in the order of `pitches`, its block in every note joined, earlier first). Only inside a tie that holds a pitch: `heldFromBlocks` (for each pitch, in the order of `pitches`, its block in every earlier note it is held on from, earlier first; empty for a pitch struck again). Only for tools that write a pitch to sound at a height, and only when not 0: `noteShift` (the semitones `transpose`, `sharp`, `flat` and `set-octave` around the note block raise a pitch written there) and `pitchShifts` (the same for each pitch's own block, in the order of `pitches`). A shift is null where the blocks around don't raise every pitch by the same semitones: `invert`, `scalar-transpose`, `accidental`, `ratio-transpose` or `harmonic`. Only for a note of a muted or soloed-out stack: `isSilent: true`.
- `music.tempoChanged`: thread, tempo in quarter notes per minute, and whether it is the master tempo.
- `music.meterChanged`: thread, beats per bar, beat value.
- `music.keyChanged`: thread, key (like `G`) and mode (like `minor`), from `set-key`.
