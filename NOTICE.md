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
- Two of the original files, `pi.tb` and `beat-factor-fun.html`, are kept unchanged in
  `plugins/import-old-project/tests/files/`, so a test can check the importer turns them into the same projects.

## Code, tables and pictures

Many plugins rewrite a part of Music Blocks in this app's own code, and some copy its tables and pictures.
Music Blocks is © Sugar Labs and contributors (<https://github.com/sugarlabs/musicblocks>), used under
AGPL-3.0-or-later. The paths on the right are files in that project. **Changes:** the code was rewritten in
TypeScript in this app's style; tables keep their values unless the file says why it differs.

| Our files | Rewritten or copied from |
| --- | --- |
| `base/app/src/themes/` (block colours) | the block colour tables of each theme |
| `base/engine/src/block-runner.ts` (backward mouths) | `js/blocks/ActionBlocks.js` |
| `plugins/*/colors.ts` (palette colours) | the light theme's palette colours |
| `plugins/*/templates.ts` and the tool templates in `plugins/*/main.ts` | the palette macros (`makeMacro`) in `js/blocks/*.js` |
| `plugins/ai/` and `server/ai/` | the flows of `js/widgets/aidebugger.js`, `aiwidget.js` (its prompt for a tune in ABC notation) and `reflection.js` with `Reflection*.js`: the chat with its history and a reset, the AI Debugger's one box to ask, make or change a project, and its making and fixing of a whole project loaded as blocks, and Reflection's choice of mentors (one for the whole project, music or code); the prompts are rewritten, and the key stays on the server |
| `plugins/arpeggio/` | `js/widgets/arpeggio.js`, `arpeggiomatrix` in `js/blocks/WidgetBlocks.js` |
| `plugins/camera/` | `camera`, `video` and `stop media` in `js/blocks/MediaBlocks.js` |
| `plugins/chord-builder/` | `js/widgets/chordbuilder.js`, `chordbuilder` in `js/blocks/WidgetBlocks.js` |
| `plugins/code/` (the `mouse` method names, like `playNote`, `setXY` and `penUp`) | `js/js-export/interface.js`, `js/widgets/jseditor.js` |
| `plugins/data/` | `js/blocks/HeapBlocks.js`, `js/blocks/DictBlocks.js`, `js/turtleactions/DictActions.js` |
| `plugins/drums/kit.ts` | `DRUMNAMES` in `js/utils/synthutils.js` |
| `plugins/ensemble/` | `js/blocks/EnsembleBlocks.js` |
| `plugins/export-abc/` | `js/abc.js` |
| `plugins/export-lilypond/` | `js/lilypond.js` |
| `plugins/import-old-project/` | the save file format of `js/SaveInterface.js` (`prepareHTML`) and `extractProjectDataFromHTML` in `js/utils/utils.js`; the block names and docks of `js/blocks/*.js` |
| `plugins/lego-scanner/brick-colors.ts`, `scan-picture.ts` | `_getColorFamily` and `_rgbToHsl` in `js/widgets/legobricks.js` (the colour families by hue, saturation and lightness, and a cell that is not the background colour plays) |
| `plugins/logic/blocks/number.ts`, `text.ts` | `js/blocks/NumberBlocks.js`, `js/blocks/MediaBlocks.js` |
| `plugins/media/` | `js/blocks/MediaBlocks.js` |
| `plugins/meter-tool/` | `js/widgets/meterwidget.js` |
| `plugins/mic/` | `loudness` and `pitch` in `js/blocks/SensorsBlocks.js` |
| `plugins/mode-wheel/` | `js/widgets/modewidget.js` |
| `plugins/music-keyboard/` | `js/widgets/musickeyboard.js` |
| `plugins/music/` | `js/blocks/PitchBlocks.js`, `RhythmBlocks.js`, `OrnamentBlocks.js`, `ToneBlocks.js`, `IntervalsBlocks.js`, `js/turtleactions/MeterActions.js`, `RhythmActions.js`, `ToneActions.js` |
| `plugins/music/modes.ts`, `chords.ts`, `blocks/interval-name.ts` | `PITCH_COLLECTIONS`, `PITCH_COLLECTION_ALIASES`, `CHORDNAMES`, `INTERVALVALUES` in `js/utils/musicutils-constants.js`, `CHORDVALUES` in `js/utils/musicutils-modecore.js` |
| `plugins/music/interval-words.ts` | `SEMITONETOINTERVALMAP` in `js/utils/musicutils-i18n.js` |
| `plugins/music/interval-temperaments.ts` | `TEMPERAMENT` in `js/utils/musicutils-temperament.js` (the ratios follow each tuning's definition) |
| `plugins/music/staff-clefs.ts`, `staff-grid.ts`, staff colours in `colors.ts` | `TREBLE`, `ALTO`, `BASS`, `GRAND_G` in `js/artwork.js` |
| `plugins/live-score/staff-glyphs.ts` (the treble and bass clef outlines, rescaled to staff steps) | `TREBLE`, `BASS` in `js/artwork.js` |
| `plugins/oscilloscope/` | `js/widgets/oscilloscope.js` |
| `plugins/phrase-maker/` | `js/widgets/phrasemaker.js` |
| `plugins/pitch-drum-matrix/` | `js/widgets/pitchdrummatrix.js` |
| `plugins/pitch-slider/` | `js/widgets/pitchslider.js` |
| `plugins/pitch-staircase/` | `js/widgets/pitchstaircase.js` |
| `plugins/program-blocks/` | `js/blocks/ProgramBlocks.js` |
| `plugins/rhythm-maker/` | `js/widgets/rhythmruler.js` |
| `plugins/sampler/` | `js/widgets/sampler.js` |
| `plugins/save-points/` | the idea of marking a moment, and asking what changed, in `js/gitDropdown.js` (kept in the browser, with no server) |
| `plugins/score/` | `js/abc.js`, `js/lilypond.js`, `DRUMNAMES` in `js/utils/synthutils.js` |
| `plugins/score/general-midi.ts` | `MIDI_INSTRUMENTS` and `DRUM_MIDI_MAP` in `js/utils/musicutils-constants.js` |
| `plugins/sensors/` | `js/blocks/SensorsBlocks.js` |
| `plugins/sound/` | `js/utils/synthutils.js` (instruments, volume curve, synths, the YIN pitch finder), `js/turtle-singer.js` |
| `plugins/statistics/` | `js/widgets/statistics.js`, `js/rubrics.js` |
| `plugins/status/` | `js/widgets/status.js` |
| `plugins/temperament/` | `js/widgets/temperament.js`, `parseSclFile` in `js/utils/tuningformats.js` |
| `plugins/tempo-tool/` | `js/widgets/tempo.js` |
| `plugins/timbre/` | `js/widgets/timbre.js` |
| `plugins/tour/slides.ts` | `HELPCONTENT` in `js/turtledefs.js` (told in our words) |
| `plugins/turtle/curves.ts` | `_estimateBezierSteps` in `js/turtle-painter.js` (the bezier step count) |
| `plugins/turtle/pen-color-part.ts` | `GetColorComponentBlock` in `js/blocks/SensorsBlocks.js` |
| `server/routes/planet*.ts` (the ideas: a secret owner key kept in the browser instead of accounts, a thumbnail with each project, tags, and remixes that record their source) | `planet/js/ServerInterface.js`, `planet/js/Publisher.js` |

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

Eleven of the drum recordings were added to Music Blocks from Sonic Pi (<https://github.com/sonic-pi-net/sonic-pi>), whose drum samples come from freesound.org under Creative Commons 0 (CC0 1.0 Universal, public domain). They are marked "Sonic Pi" in the table below.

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
| `heavy-kick.mp3` | `heavy_kick.js` | Sonic Pi: "Original sample: drum_heavy_kick (freesound.org / Sonic Pi)" | Creative Commons 0 (CC0 1.0 Universal) |
| `snare.mp3` | `snare.js` | Not recorded | Not recorded |
| `hard-snare.mp3` | `snare_hard.js` | Sonic Pi: "Original sample: drum_snare_hard (freesound.org / Sonic Pi)" | Creative Commons 0 (CC0 1.0 Universal) |
| `soft-snare.mp3` | `snare_soft.js` | Sonic Pi: "Original sample: drum_snare_soft (freesound.org / Sonic Pi)" | Creative Commons 0 (CC0 1.0 Universal) |
| `snare-roll.mp3` | `snare_roll.js` | Sonic Pi: "Original sample: drum_roll (freesound.org / Sonic Pi)" | Creative Commons 0 (CC0 1.0 Universal) |
| `tom.mp3` | `tom.js` | Not recorded | Not recorded |
| `high-tom.mp3` | `tom_hi.js` | Sonic Pi: "Original sample: drum_tom_hi_hard (freesound.org / Sonic Pi)" | Creative Commons 0 (CC0 1.0 Universal) |
| `mid-tom.mp3` | `tom_mid.js` | Sonic Pi: "Original sample: drum_tom_mid_soft (freesound.org / Sonic Pi)" | Creative Commons 0 (CC0 1.0 Universal) |
| `low-tom.mp3` | `tom_lo.js` | Sonic Pi: "Original sample: drum_tom_lo_hard (freesound.org / Sonic Pi)" | Creative Commons 0 (CC0 1.0 Universal) |
| `floor-tom.mp3` | `floortom.js` | Not recorded | Not recorded |
| `bass-drum.mp3` | `bassdrum.js` | "Bass Drum sample from <https://freewavesamples.com/bass-drum-1>" | Not recorded |
| `cup-drum.mp3` | `cup.js` | Not recorded | Not recorded |
| `darbuka-drum.mp3` | `darbuka.js` | Not recorded | Not recorded |
| `taiko.mp3` | `japanese_drum.js` | "Japanese Drum sample from <https://audiostock.jp>. Modified from <https://freesound.org/people/whatsanickname4u/sounds/95624/>" | Not recorded |
| `hi-hat.mp3` | `hihat.js` | Not recorded | Not recorded |
| `closed-hi-hat.mp3` | `cymbal_closed.js` | Sonic Pi: "Original sample: drum_cymbal_closed (freesound.org / Sonic Pi)" | Creative Commons 0 (CC0 1.0 Universal) |
| `open-hi-hat.mp3` | `cymbal_open.js` | Sonic Pi: "Original sample: drum_cymbal_open (freesound.org / Sonic Pi)" | Creative Commons 0 (CC0 1.0 Universal) |
| `pedal-hi-hat.mp3` | `cymbal_pedal.js` | Sonic Pi: "Original sample: drum_cymbal_pedal (freesound.org / Sonic Pi)" | Creative Commons 0 (CC0 1.0 Universal) |
| `ride-bell.mp3` | `ridebell.js` | Not recorded | Not recorded |
| `cow-bell.mp3` | `cowbell.js` | Not recorded | Not recorded |
| `high-cow-bell.mp3` | `sonic_cowbell.js` | Sonic Pi: "Original sample: drum_cowbell (freesound.org / Sonic Pi)" | Creative Commons 0 (CC0 1.0 Universal) |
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
