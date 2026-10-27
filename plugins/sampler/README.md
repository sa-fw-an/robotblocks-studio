# sampler plugin

Turn a sound file into an instrument, as with v3's Sampler widget (`widgets/sampler.js`) and its
`customsample` block. Upload a sound, say which pitch it was recorded at, and `set instrument`
plays it at any pitch.

## Blocks

| Palette | Blocks |
|---|---|
| Tools (`tools.tools`) | `sampler` (a tool block: a Start with the trigger `tool`) |
| Tone (`music.tone`) | `sample-instrument` |

- `sample-instrument` has the slots `name` (default `sample`), `file` (a sound in the project's
  assets), `pitch` (a note name, C to B with sharps, default C) and `octave` (0 to 9, default 4).
  It does nothing when it runs: wherever it sits, it makes the instrument `sampler.<name>`, named
  as the `sound.instrument` slot reads typed text (`My Voice` gives `sampler.my-voice`).
- `sampler` holds the `sample-instrument` block the Sampler tool edits.

## The instrument

- The file's bytes come from `api.assets.read` and get a `blob:` address in the page. The plugin
  adds the instrument to the `sound` service as a pitched sample with one recording at
  `<pitch><octave>`, like `A3`. A note plays it sped up or slowed down to its pitch, as the
  sound service plays every recording.
- It does this on `program.opened`, on every `program.changed` (only when a sample really changed)
  and in `prepare`, which also loads the files before run time 0.
- A sample with no file, or whose bytes this browser doesn't have, adds no instrument, so it plays
  the sound service's simple synth.

## The Sampler tool

Opened by clicking a `sampler` block, or from Settings › Project › Tools… (then it edits the first
`sampler` block, or offers to add one). It shows the name, the sound file with an Upload button,
the pitch and octave, and two buttons: Play the sound (the sample at its own pitch, so as
recorded) and Play the pitch (a plain sine tone at that pitch, to tune the sample by ear).

- Uploading keeps the file with `api.assets.store`, then one edit step adds it to the project's
  assets (if it isn't there yet) and points the `file` slot at it. A file the store refuses
  (over 20 MB, or not a common sound type) shows a message instead.
- Every change is one edit step with `source: 'tool'`. The name is written when typing is done.
- *Not built yet:* recording from the microphone. The `sound.mic` service only gives readings
  (loudness and pitch), not recorded sound, so the tool uses the upload path (07 §14).

## Needs

- `tools`: the Tools palette for the `sampler` block.
- `music`: the Tone palette for `sample-instrument`, and `set instrument`.
- `sound`: plays the samples.

## Services it gives

None.

## Messages it sends

None.
