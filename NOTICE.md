# Notice

RobotBlocks Studio is free software under the GNU Affero General Public License, version 3 or later
(AGPL-3.0-or-later, see `LICENSE`). Some of its files come from another project under the same licence. This
file says which ones, who made them, and what we changed.

## Example projects

The example projects in `apps/studio/examples/` come from **Music Blocks** and its **Turtle Blocks** examples,
© Sugar Labs and contributors, <https://github.com/sugarlabs/musicblocks>, used under AGPL-3.0-or-later.

- **Authors:** Music Blocks doesn't record an author for each example. Music Blocks is a fork of Turtle Blocks
  (TurtleArtJS) by Walter Bender, with designs by Devin Ulibarri and work by the Sugar Labs community.
- **Changes:** each project was converted to this app's project format. Blocks this app doesn't have were
  removed or swapped for blocks it has, and titles and shown text were changed to name this app. The pictures
  inside the projects are kept as files in `apps/studio/examples/assets/`. Projects that only checked how the
  old app behaved were left out.

## Translations

The words in each `text/<language>.json` file other than English, Spanish and Arabic come from the human
translations of Music Blocks (its `po/*.po` files), used under AGPL-3.0-or-later. They were copied into this
app's text files, matched by their English words. Thank you to everyone who translated them:

- **Azərbaycanca** (`az`, from `po/az.po`): Jamal Ali
- **বাংলা** (`bn`, from `po/bn.po`): Nasir Khan Saikat
- **Deutsch** (`de`, from `po/de.po`): Gudrum Mathaes
- **Français** (`fr`, from `po/fr.po`): Harihara Vardhan
- **Avañeʼẽ** (`gug`, from `po/gug.po`): Martin Oesterreich; Walter Bender
- **עברית** (`he`, from `po/he.po`): Larry
- **हिन्दी** (`hi`, from `po/hi.po`): Harihara Vardhan; Walter Bender
- **Igbo** (`ig`, from `po/ibo.po`): Chukwuebuka Abazie
- **Italiano** (`it`, from `po/it.po`): arosella
- **日本語** (`ja`, from `po/ja.po`): Devin Ulibarri; Sachiko Nakajima
- **한국어** (`ko`, from `po/ko.po`): Donghee Park
- **मराठी** (`mr`, from `po/mr.po`): Harihara Vardhan
- **Português (Brasil)** (`pt-BR`, from `po/pt.po`): Paulo Francisco Slomp; Walter Bender
- **Runasimi** (`quz`, from `po/quz.po`): Irma
- **தமிழ்** (`ta`, from `po/ta.po`): Thangamani
- **తెలుగు** (`te`, from `po/te.po`): Harihara Vardhan
- **ไทย** (`th`, from `po/th.po`): Sawaros T.
- **Türkçe** (`tr`, from `po/tr.po`): Chris
- **اردو** (`ur`, from `po/ur.po`): AliyanA1
- **简体中文** (`zh-CN`, from `po/zh_CN.po`): Emily Ong Hui Qi
- **繁體中文** (`zh-TW`, from `po/zh_TW.po`): Yuan

## Sounds

The recordings in `plugins/sound/samples/` and `plugins/drums/samples/` come from Music Blocks v3 by Sugar Labs (<https://github.com/sugarlabs/musicblocks>, `sounds/samples/*.js`), licensed AGPL-3.0-or-later as a whole. We turned its base64 WAV data into MP3 files and cut the silence at the start. Nothing else was changed.

The instrument base notes, the drum kit list and the default volumes come from its `js/utils/synthutils.js` (`SAMPLECENTERNO`, `MULTIPITCH`, `DRUMNAMES`, `DEFAULTSYNTHVOLUME`). Seven base notes were measured again and corrected: banjo, celeste, clarinet, harmonium, trumpet, tuba and xylophone.

"Not recorded" below means the original file carries no note about where the sound came from or under what licence.

### Terms that clash with sharing

These five carry terms that may not allow sharing them freely. Check them before a public release.

| File | Why |
| --- | --- |
| `plugins/sound/samples/double-bass.mp3` | From the Philharmonia Orchestra's sound samples. No licence is stated, and the Philharmonia's own terms limit how its samples may be passed on. |
| `plugins/sound/samples/oboe.mp3` | Philharmonia Orchestra, as above. |
| `plugins/sound/samples/trombone.mp3` | Philharmonia Orchestra, as above. |
| `plugins/sound/samples/trumpet.mp3` | Philharmonia Orchestra, as above. |
| `plugins/drums/samples/raindrop.mp3` | CC BY-NC 4.0: no commercial use. |

### Instruments (`plugins/sound/samples/`)

| File | Original file | Source note | Licence |
| --- | --- | --- | --- |
| `piano.mp3` | `piano.js` | Not recorded | Not recorded |
| `harmonium.mp3` | `harmonium.js` | Not recorded | Not recorded |
| `celeste.mp3` | `celeste.js` | "Celeste sample from freewavesamples.com" | freewavesamples.com licence (<https://freewavesamples.com/about-us-license>) |
| `violin.mp3` | `violin.js` | Not recorded | Not recorded |
| `viola.mp3` | `viola.js` | Not recorded | Not recorded |
| `cello.mp3` | `cello.js` | Not recorded | Not recorded |
| `double-bass.mp3` | `doublebass.js` | "Sound Sample from Philharmonia Orchestra (<https://www.philharmonia.co.uk/explore/sound_samples/double_bass&&filter_pitch=C4>). Sound edited using Polyphone and MuseScore" | Not recorded (see above) |
| `guitar.mp3` | `guitar.js` | Not recorded | Not recorded |
| `acoustic-guitar.mp3` | `acguit.js` | Not recorded | Not recorded |
| `electric-guitar.mp3` | `electricguitar.js` | "Electric guitar sample from freewavesamples.com" | freewavesamples.com licence (<https://freewavesamples.com/about-us-license>) |
| `bass.mp3` | `bass.js` | Not recorded | Not recorded |
| `banjo.mp3` | `banjo.js` | "Banjo sample from freewavesamples.com" | freewavesamples.com licence (<https://freewavesamples.com/about-us-license>) |
| `mandolin-a4.mp3` | `mandolin.js` | Not recorded | Not recorded |
| `mandolin-a5.mp3` | `mandolin.js` | Not recorded | Not recorded |
| `mandolin-a6.mp3` | `mandolin.js` | Not recorded | Not recorded |
| `sitar.mp3` | `sitar.js` | "Sitar sample from freewavesamples.com" | freewavesamples.com licence (<https://freewavesamples.com/about-us-license>) |
| `koto.mp3` | `koto.js` | "Koto sample from freewavesamples.com" | freewavesamples.com licence (<https://freewavesamples.com/about-us-license>) |
| `dulcimer.mp3` | `dulcimer.js` | "Dulcimer sample from freewavesamples.com" | freewavesamples.com licence (<https://freewavesamples.com/about-us-license>) |
| `flute.mp3` | `flute.js` | Not recorded | Not recorded |
| `clarinet.mp3` | `clarinet.js` | Not recorded | Not recorded |
| `saxophone.mp3` | `saxophone.js` | "Edited using Polyphone and Musescore" | Not recorded |
| `oboe.mp3` | `oboe.js` | "Sound Sample from Philharmonia Orchestra (<https://www.philharmonia.co.uk/explore/sound_samples/oboe&&filter_pitch=C4>). Sound edited using Polyphone and MuseScore" | Not recorded (see above) |
| `bassoon.mp3` | `bassoon.js` | "Bassoon sample from freewavesamples.com" | freewavesamples.com licence (<https://freewavesamples.com/about-us-license>) |
| `trumpet.mp3` | `trumpet.js` | "Trumpet sound from Philharmonia Orchestra (<https://www.philharmonia.co.uk/explore/sound_samples>). Edited using Musescore and Polyphone" | Not recorded (see above) |
| `trombone.mp3` | `trombone.js` | "Sound Sample from Philharmonia Orchestra (<https://www.philharmonia.co.uk/explore/sound_samples/trombone&filter_pitch=&filter_length=Long>). Sound edited using Polyphone and MuseScore" | Not recorded (see above) |
| `tuba.mp3` | `tuba.js` | "Edited using Polyphone and Musescore" | Not recorded |
| `xylophone.mp3` | `xylophone.js` | "Xylophone sample from <https://audiostock.jp>, <https://freesound.org/people/Samulis/sounds/374699/>" | Not recorded |
| `vibraphone.mp3` | `vibraphone.js` | "Vibraphone sample from <https://audiostock.jp>, from <https://freesound.org/people/acollier123/sounds/315698/>" | Not recorded |

### Drums and effects (`plugins/drums/samples/`)

| File | Original file | Source note | Licence |
| --- | --- | --- | --- |
| `kick.mp3` | `kick.js` | Not recorded | Not recorded |
| `snare.mp3` | `snare.js` | Not recorded | Not recorded |
| `tom.mp3` | `tom.js` | Not recorded | Not recorded |
| `floor-tom.mp3` | `floortom.js` | Not recorded | Not recorded |
| `bass-drum.mp3` | `bassdrum.js` | "Bass Drum sample from <https://freewavesamples.com/bass-drum-1>" | Not recorded |
| `cup-drum.mp3` | `cup.js` | Not recorded | Not recorded |
| `darbuka-drum.mp3` | `darbuka.js` | Not recorded | Not recorded |
| `taiko.mp3` | `japanese_drum.js` | "Japanese Drum sample from <https://audiostock.jp>. Modified from <https://freesound.org/people/whatsanickname4u/sounds/95624/>" | Not recorded |
| `hi-hat.mp3` | `hihat.js` | Not recorded | Not recorded |
| `ride-bell.mp3` | `ridebell.js` | Not recorded | Not recorded |
| `cow-bell.mp3` | `cowbell.js` | Not recorded | Not recorded |
| `triangle-bell.mp3` | `triangle.js` | Not recorded | Not recorded |
| `finger-cymbals.mp3` | `fingercymbal.js` | Not recorded | Not recorded |
| `chime.mp3` | `chime.js` | Not recorded | Not recorded |
| `gong.mp3` | `gong.js` | "Gong sample from <https://freesound.org/people/qubodup/sounds/157432>" | Creative Commons 0 |
| `clang.mp3` | `clang.js` | Not recorded | Not recorded |
| `crash.mp3` | `crash.js` | Not recorded | Not recorded |
| `bottle.mp3` | `bottle.js` | Not recorded | Not recorded |
| `clap.mp3` | `clap.js` | Not recorded | Not recorded |
| `slap.mp3` | `slap.js` | Not recorded | Not recorded |
| `splash.mp3` | `splash.js` | Not recorded | Not recorded |
| `bubbles.mp3` | `bubbles.js` | Not recorded | Not recorded |
| `raindrop.mp3` | `raindrop.js` | "Rain drop sample from Orange Free Sounds. See <http://www.orangefreesounds.com/>" | "Permitted for non-commercial use under license Attribution-NonCommercial 4.0 International (CC BY-NC 4.0)" (see above) |
| `cat.mp3` | `cat.js` | Not recorded | Not recorded |
| `cricket.mp3` | `cricket.js` | Not recorded | Not recorded |
| `dog.mp3` | `dog.js` | Not recorded | Not recorded |
| `duck.mp3` | `duck.js` | Not recorded | Not recorded |
