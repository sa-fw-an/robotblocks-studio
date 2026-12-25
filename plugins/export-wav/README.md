# export-wav plugin

Two ways to save a project's sound as a WAV file:

- **WAV sound file** in Export…, made from the blocks. It is exact, but nobody is there to talk,
  click or press keys while it is made.
- **Record the sound live (WAV)** in the project menu, for a project that uses those.

Export… makes a real `.wav` file of a whole run, made faster than real time.
The WAV file is written by our own small code: 16-bit PCM, stereo, 44,100 samples a second.

## How Export… works

- It asks for a headless render of the project. The render's `sound.*` bookings are exactly what
  live play books, so the file sounds the same as live play.
- The Mixer's volumes are part of each booking, so the file is as loud as Play.
- A muted or soloed-out stack is left out, as in every export: exports follow what you hear.
- It hands those bookings to the sound plugin's `sound.render` service, which plays them into an
  offline audio graph through the same instruments, effects and limiter as live play.
- The sound is made 20 seconds at a time (`sound-pieces.ts`, `render-wav.ts`), so only one piece is
  ever held as raw sound. Each piece runs on until its last notes have rung out, laid over the
  next. A song of more than one piece shows a bar with **Cancel**, heard after the piece being made.
- A 1.5 s tail lets the last notes and effects fade out.
- A project that plays no note or drum makes no file: a warning says there is nothing to save.
- A WAV is cut at 30 minutes on computers and 10 minutes on phones and tablets (a finger as the
  main pointer), because the finished file, about 10 MB a minute, is held until it is saved. A
  `forever` program is cut there too.

## How Record works

- It plays the project from the start and keeps what the speakers play (`live-recording.ts`), after
  the volume and the limiter. A red light and **Stop recording** show in the toolbar meanwhile.
- The recording ends 1.5 s after the program does, or at once when it is stopped, and it stops
  itself at the same longest times as the export. The file is named after the project.
- `sound-listener.ts` takes the samples from the browser's audio thread (`listen-worklet.ts`) at the
  computer's own rate, often 48,000 a second. The browser's MediaRecorder is not used: it leaves
  long silences out, so a rest would come out short.

## Needs

- `sound`: its `sound.render` service makes the sound, and `sound.output` gives the live sound.

## Services it gives

None.

## Messages it sends

None.
