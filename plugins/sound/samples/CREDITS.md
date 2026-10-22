# Sample credits

Every recording here comes from Music Blocks v3 (`sounds/samples/*.js`, licensed AGPL-3.0-or-later
as a whole). `scripts/extract-v3-samples.ts` turned v3's base64 WAV data into these MP3 files and cut
the silence at the start. Nothing else was changed.

The base notes come from v3's `SAMPLECENTERNO` and `MULTIPITCH`, and the default volumes from
`DEFAULTSYNTHVOLUME`, all in v3's `js/utils/synthutils.js`. Measuring each recording's pitch found
seven of v3's base notes wrong, so these use the note the recording really sounds:

| Recording | v3 says | It sounds |
| --- | --- | --- |
| `banjo.mp3` | C6 | C5 |
| `celeste.mp3` | C3 | C4 |
| `clarinet.mp3` | C4 | G4 |
| `harmonium.mp3` | C4 | C3 |
| `trumpet.mp3` | C3 | C4 |
| `tuba.mp3` | C4 | C3 |
| `xylophone.mp3` | C4 | C5 |

"Not recorded in v3" means v3's file carries no comment about where the sound came from.

## Terms that clash with sharing

These five carry terms that may not allow us to share them freely. The owner should check them
before a public release.

| File | Why |
| --- | --- |
| `double-bass.mp3` | From the Philharmonia Orchestra's sound samples. v3 states no licence, and the Philharmonia's own terms limit how its samples may be passed on. |
| `oboe.mp3` | Philharmonia Orchestra, as above. |
| `trombone.mp3` | Philharmonia Orchestra, as above. |
| `trumpet.mp3` | Philharmonia Orchestra, as above. |
| `raindrop.mp3` (drums plugin) | CC BY-NC 4.0: no commercial use. See `plugins/drums/samples/CREDITS.md`. |

## Every file

| File | Instrument | v3 file | v3's source comment | Licence, as v3 states it |
| --- | --- | --- | --- | --- |
| `piano.mp3` | piano | `piano.js` | Not recorded in v3 | Not recorded in v3 |
| `harmonium.mp3` | harmonium | `harmonium.js` | Not recorded in v3 | Not recorded in v3 |
| `celeste.mp3` | celeste | `celeste.js` | "Celeste sample from freewavesamples.com" | freewavesamples.com licence (<https://freewavesamples.com/about-us-license>) |
| `violin.mp3` | violin | `violin.js` | Not recorded in v3 | Not recorded in v3 |
| `viola.mp3` | viola | `viola.js` | Not recorded in v3 | Not recorded in v3 |
| `cello.mp3` | cello | `cello.js` | Not recorded in v3 | Not recorded in v3 |
| `double-bass.mp3` | double bass | `doublebass.js` | "Sound Sample from Philharmonia Orchestra (<https://www.philharmonia.co.uk/explore/sound_samples/double_bass&&filter_pitch=C4>). Sound edited using Polyphone and MuseScore" | Not recorded in v3 (see above) |
| `guitar.mp3` | guitar | `guitar.js` | Not recorded in v3 | Not recorded in v3 |
| `acoustic-guitar.mp3` | acoustic guitar | `acguit.js` | Not recorded in v3 | Not recorded in v3 |
| `electric-guitar.mp3` | electric guitar | `electricguitar.js` | "Electric guitar sample from freewavesamples.com" | freewavesamples.com licence (<https://freewavesamples.com/about-us-license>) |
| `bass.mp3` | bass | `bass.js` | Not recorded in v3 | Not recorded in v3 |
| `banjo.mp3` | banjo | `banjo.js` | "Banjo sample from freewavesamples.com" | freewavesamples.com licence (<https://freewavesamples.com/about-us-license>) |
| `mandolin-a4.mp3` | mandolin (A4) | `mandolin.js` | Not recorded in v3 | Not recorded in v3 |
| `mandolin-a5.mp3` | mandolin (A5) | `mandolin.js` | Not recorded in v3 | Not recorded in v3 |
| `mandolin-a6.mp3` | mandolin (A6) | `mandolin.js` | Not recorded in v3 | Not recorded in v3 |
| `sitar.mp3` | sitar | `sitar.js` | "Sitar sample from freewavesamples.com" | freewavesamples.com licence (<https://freewavesamples.com/about-us-license>) |
| `koto.mp3` | koto | `koto.js` | "Koto sample from freewavesamples.com" | freewavesamples.com licence (<https://freewavesamples.com/about-us-license>) |
| `dulcimer.mp3` | dulcimer | `dulcimer.js` | "Dulcimer sample from freewavesamples.com" | freewavesamples.com licence (<https://freewavesamples.com/about-us-license>) |
| `flute.mp3` | flute | `flute.js` | Not recorded in v3 | Not recorded in v3 |
| `clarinet.mp3` | clarinet | `clarinet.js` | Not recorded in v3 | Not recorded in v3 |
| `saxophone.mp3` | saxophone | `saxophone.js` | "Edited using Polyphone and Musescore" | Not recorded in v3 |
| `oboe.mp3` | oboe | `oboe.js` | "Sound Sample from Philharmonia Orchestra (<https://www.philharmonia.co.uk/explore/sound_samples/oboe&&filter_pitch=C4>). Sound edited using Polyphone and MuseScore" | Not recorded in v3 (see above) |
| `bassoon.mp3` | bassoon | `bassoon.js` | "Bassoon sample from freewavesamples.com" | freewavesamples.com licence (<https://freewavesamples.com/about-us-license>) |
| `trumpet.mp3` | trumpet | `trumpet.js` | "Trumpet sound from Philharmonia Orchestra (<https://www.philharmonia.co.uk/explore/sound_samples>). Edited using Musescore and Polyphone" | Not recorded in v3 (see above) |
| `trombone.mp3` | trombone | `trombone.js` | "Sound Sample from Philharmonia Orchestra (<https://www.philharmonia.co.uk/explore/sound_samples/trombone&filter_pitch=&filter_length=Long>). Sound edited using Polyphone and MuseScore" | Not recorded in v3 (see above) |
| `tuba.mp3` | tuba | `tuba.js` | "Edited using Polyphone and Musescore" | Not recorded in v3 |
| `xylophone.mp3` | xylophone | `xylophone.js` | "Xylophone sample from <https://audiostock.jp>, <https://freesound.org/people/Samulis/sounds/374699/>" | Not recorded in v3 |
| `vibraphone.mp3` | vibraphone | `vibraphone.js` | "Vibraphone sample from <https://audiostock.jp>, from <https://freesound.org/people/acollier123/sounds/315698/>" | Not recorded in v3 |
