# sound plugin

Plays sounds at exact times, using Tone.js. It hands the audio clock to the engine, so the sound card's own time becomes the master clock.

## Needs

Nothing.

## What it adds

- The `sound.instrument` slot type, with a picker: a family on the inner ring, then an instrument. Picking one plays a note on it.
- A status bar piece: "Loading sounds…" when loading takes a while, "Tap to turn on sound" until sound is on, and a hint when the system stops sound (a phone call, sleep).
- No blocks. Music and drums use the service.

## Services it gives

- `sound`: add and list instruments (`listTunedInstruments` lists only those that can play a pitch), load them, book notes and hits, stop one instrument at a time you give (`stopInstrument`), set the master volume, and silence everything. Types in `services.ts`.
  Previews play at once, outside any run: `playNow` and `hitNow` for a set length, and `holdNow` for a
  note that sounds until `releaseNow(channel)` lets go of its channel, like a key held down (at
  most 30 s). `bendNow(channel, hz)` slides a held note to another pitch without starting it again. Before its instrument has loaded, a held note plays a short 0.5 s preview instead,
  so a release can never come before the sound.
  A tool's Play uses `playPreview(steps, showStep)`: once the steps' instruments are ready, it
  books every step on the sound clock (`preview.ts`), so the preview keeps time however busy the
  page is, and a page timer only tells `showStep` which step sounds. With `nextSteps` it goes on
  until stopped: more steps are booked a second before the last ones end, to follow right after
  them. Its stop cancels the steps still to come; a sound already started rings out.
- `sound.mix`: `moveThreads(mixVolumeOf)` slides each thread's gain to its new volume in the mix, over 0.03 s, so a sound that plays follows a slider with no click. Music calls it for the Mixer. A booking brings its thread's volume in the mix as `mixVolume` (0 to 100, left out at 100), after the note's own volume: 50 halves the wave, about 6 dB quieter (`thread-gains.ts`).
- `sound.clock`: books sounds ahead at exact clock times outside any run (`sound-clock.ts`), for a tool that keeps time with
  a person, like Play along. `now()` less `outputDelay()` is the time heard now, and `cancelBooked(channels)` drops what
  hasn't started yet. Load the instruments first.
- `sound.scope`: `readWaves()` gives the latest 2048 samples of each thread that has made a sound, in the order they first sounded, for the Oscilloscope tool. It reads each thread before the master volume and limiter. A thread's analyser is made on its first read. An ended thread is let go when another thread first sounds, and all are let go when the plugin is switched off (`tone-scope.ts`).
- `sound.render`: plays a headless render's `sound.*` bookings into an offline audio graph (Tone's `Offline`), through the same instruments, effects and limiter as live play, and gives back the samples, for WAV export. In `sound-render.ts`. Inside it, voices are never let go early, because an offline render runs all its timers before it renders.
- `sound.mic`: the one microphone, shared by the mic blocks and the tuner. `open()` asks for it after a click like Play and gives false if the user says no or the browser can't listen to it; `read()` gives the loudness now (0 to 100, the wave's root mean square times 100) and the pitch heard in Hz, or 0 when the sound has none; `startRecording()` and `stopRecording()` record a clip, for the Sampler; `close()` lets go once every part that opened it has closed it, so call it once for each `open()`, refused or not. The pitch comes from the same YIN finder as `sound.pitch`, right to within 3 cents from 60 Hz to 1500 Hz. It listens through a plain Web Audio analyser in `mic.ts`, outside Tone, and reads 0 while closed or refused, and in a headless render, so an export never reads the room. Turning the plugin off lets go too.
- `sound.singing`: follows someone who sings, hums or whistles, for Hum to blocks. `follow(listener)` asks for the microphone and gives `{ stop }`, or `{ problem }`: `refused`, `missing` or `busy`. The listener's `hear` gets a **moment** each 0.02 seconds: when, how loud (0 to 1) and the pitch in Hz, or 0. Its `ended` tells that the microphone was unplugged. It has a stream of its own, with the browser's noise filter off, as that takes a steady hum for noise (`follow-voice.ts`). The pitch finder reads through more noise than the one of `sound.mic` (`findVoicePitch`), and a page that is busy for up to half a second loses no moments (`voice-moments.ts`).
- `sound.pitch`: `findPitch(bytes)` decodes a sound file in the browser and finds its main pitch in Hz, from its loudest 2048 samples, with the YIN method (`find-pitch.ts`). It gives undefined for silence or noise. The Sampler's tuner uses it.
- `sound.output`: `captureStream()` sends the sound going to the speakers, after the master volume and limiter, into a new `MediaStream` too, for a live recording of the stage; `release()` stops it and its tracks (`tone-capture.ts`).
- `sound.names`: `nameOf(instrument)` gives an instrument's words in the language shown, the same the instrument picker shows (`sound.flute` is "flute"); another plugin's instrument comes back by its full name. The Live score names its pitch staves with it. `listPrograms()` gives each own instrument's General MIDI programs: the one a file gets (`writes`) and those that read back as it (`reads`), from its entry in `instruments.ts`. Two instruments may write one program, but only one reads it. The score plugin uses them for MIDI files and Import Music.

## Instruments

- The 26 sampled instruments, like `sound.piano` and `sound.flute`, play recordings (MP3 files in `samples/`). Each note plays the nearest recording, shifted to its pitch. The mandolin has three recordings (A4, A5, A6). When a note ends, its recording fades out over 0.1 s on an exponential curve.
- The simple synths (`sound.sine`, `sound.square`, `sound.triangle`, `sound.sawtooth`, `sound.am`, `sound.fm`, `sound.duo`) and `sound.electronic-synth` stay Tone.js synths: the simple synths fade in and out over 30 ms, AM and FM have a square modulation and 0.5 s release, and the electronic synth is Tone's AM synth as it comes. The AM synth and the duo's two voices are triangle waves, not pure sines, so their low notes are heard on small speakers. The list is in `instruments.ts`.
- Each instrument may have a default volume: volume 50 plays at it. The viola and violin are quiet (20), the piano loud (100).
- Where each recording came from, and its licence, is in the "Sounds" section of `NOTICE.md` at the root of the repo.
- Other plugins add their own, like the drums plugin's kit, with `registerInstrument`. A source is a synth, a pitched sample (recordings and their notes) or an unpitched sample, which plays as recorded to its end, like a drum. A recording may carry `cents`: every note plays it that many cents higher, as the Sampler's cents slider tunes a sample.
- A **designed synth** (`kind: 'designed-synth'`) is an instrument made in the Timbre tool: an oscillator (a wave and how many of its harmonics), an AM, FM or duo synth, partial weights, an envelope, filters and effects (`SynthDesign` in `services.ts`). Every note of it plays through the design's effects, then the note's own, and uses the design's vibrato when the note has none. Its release may be longer than the 0.5 s of the ready-made synths: each voice is counted as sounding, and kept, until its own fade-out is over. It plays live and offline through the same voice code (`tone-designed-synth.ts`).
- Synths for noise: `white-noise`, `pink-noise` and `brown-noise`, which last the whole length of the sound.
- An unknown instrument, or one whose file fails to load, plays a simple synth instead, and `load` reports it. The next Play or preview tries the file again, and Play shows a warning when a sound did not load, or when a block names an instrument no plugin added.

## Messages it sends

None.

## How it works

- `start` makes the audio output, gives it to the engine as the clock (`api.time.provideClock`), adds the instruments and provides the services above.
- The `prepare` hook waits for any Stop fade to end, then loads every instrument named in the project's `sound.instrument` slots. A headless run skips all of that and shows no "Loading sounds…": it only records, and `sound.render` loads what a WAV export needs into its own offline graph.
- A sample's files are fetched and decoded only when a project or picker first needs the instrument, and stay in memory after. The service worker keeps them for offline use.
- An instrument the scan couldn't see loads when first played. The whole run waits for it (`api.engine.holdRunUntil`), so threads stay in sync. Stop drops the bookings still waiting, and a load that ends after Stop never holds up the next run.
- In a headless render (`api.engine.isRendering()`), notes, hits, stopped instruments and master volume changes are recorded with `api.engine.record` as `sound.note`, `sound.hit`, `sound.stopInstrument` and `sound.masterVolume`, and nothing plays or loads. Exporters read the same bookings Play would have played.
- What a note or hit plays on each kind of source, and which files a source loads, is in `source-sounds.ts`.
- Previews go by the audio clock itself, as the engine's clock is the page's until the first Play.
- When a run starts at a later block, notes and hits from before it are not booked (`api.time.isSkipped`), and the last master volume set before it applies from its start.
- Bookings turn run time into clock time (`api.time.toClockTime`). A time already past plays at once. A sound shorter than 10 ms sounds for 10 ms.
- A note may carry partials (how loud each harmonic is, in place of a synth's own; a recording and a noise keep theirs), vibrato, effects (tremolo, chorus, phaser, distortion), a glide from another pitch and a pan (-100 left to 100 right; a hit may carry a pan too). Each voice gets its own effect nodes, so one thread's effects never change another's.
- A note's loudness is its voice's fader level, never the synth's velocity: on the AM and FM synths a velocity also softens the modulator and changes the sound.
- Each synth except the electronic synth plays one voice per thread: a thread's next note on it cuts the last note's fade-out, and on the AM and FM synths starts its modulation full, so it doesn't swell in again. Chord notes start together, so they all play. Recorded instruments and the electronic synth let notes ring into each other.
- At most 32 voices sound at once. One more steals a voice that is already fading out, else the oldest in the same channel, else the oldest overall. A stolen voice fades out over 10 ms.
- Every voice plays into one master volume, then a gentle limiter (at -3 dB) before the speakers, so many loud voices together never clip.
- The `stopped` run hook fades every sound out in 30 ms.
- Sound starts on a click or key press on the page, and again after the system stops it.
- Safari refuses the microphone while the page says it only plays sound, so every part asks for it with `askForMicrophone` and
  gives it back with `letGo` (`microphone.ts`). While one is asked for or open the audio session is `play-and-record`, else
  `playback`, which sounds even with the iPhone's silent switch on.
- Tone keeps the waves it makes for harmonics, and plays one made at another sample rate off pitch. So they are forgotten when
  a voice starts at another rate, as in a WAV export at 44,100 Hz after live play at 48,000 Hz (`tone-wave-cache.ts`).
- Only the `tone-*.ts` files touch Tone.js. Tests use a recorded fake instead, so they never make real sound.
