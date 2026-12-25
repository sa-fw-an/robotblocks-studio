# Notice

RobotBlocks Studio is free software under the GNU Affero General Public License, version 3 or later
(AGPL-3.0-or-later, see `LICENSE`). Some of its files come from other projects. This
file says which ones, who made them, and what we changed.

## Example projects

The example projects in `apps/studio/examples/` come from **Music Blocks** and its **Turtle Blocks** examples,
© Sugar Labs and contributors, <https://github.com/sugarlabs/musicblocks>, used under AGPL-3.0-or-later.

- **Authors:** Music Blocks doesn't record an author for each example. Music Blocks is a fork of Turtle Blocks
  (TurtleArtJS) by Walter Bender, with designs by Devin Ulibarri and work by the Sugar Labs community.
- **Changes:** each project was converted to this app's project format. Blocks this app doesn't have were
  removed or swapped for blocks it has, and titles and shown text were changed to name this app. The pictures
  inside the projects are kept as files in `apps/studio/examples/assets/`. The pictures in
  `apps/studio/examples/pictures/` were drawn by running each project in this app. Projects that only checked
  how the old app behaved were left out.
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
| `base/app/src/window/window-keys.ts`, `base/app/src/editor/view-keys.ts`, `base/app/src/editor/stack-arrow-keys.ts`, the `shortcuts` of `plugins/stage/main.ts` and `plugins/export-blocks-image/main.ts` (Alt+R, Alt+S, Alt+E, Alt+B, Shift+Space, Page Up, Page Down, End, and moving a stack 20 px with the arrows) | `js/activity/keyboard-controller.js` |
| `plugins/lessons/` (the ten lessons' story, hints, rewards and badges; the lesson checks; progress and the Explorer Journal; the starter blocks, converted from the lesson projects) | `js/practiceLessons/practiceLessons.json`, `practiceValidator.js`, `practiceManager.js`, `practiceUI.js`, `js/practice_projects/*.tb` |
| `base/engine/src/block-runner.ts` (backward mouths) | `js/blocks/ActionBlocks.js` |
| `plugins/*/colors.ts` (palette colours) | the light theme's palette colours |
| `plugins/*/templates.ts` and the tool templates in `plugins/*/main.ts` | the palette macros (`makeMacro`) in `js/blocks/*.js` |
| `plugins/ai/` and `server/ai/` | the flows of `js/widgets/aidebugger.js`, `aiwidget.js` (its prompt for a tune in ABC notation) and `reflection.js` with `Reflection*.js`: the chat with its history and a reset, the AI Debugger's one box to ask, make or change a project, and its making and fixing of a whole project loaded as blocks, and Reflection's choice of mentors (one for the whole project, music or code); the prompts are rewritten, and the key stays on the server |
| `plugins/arpeggio/` | `js/widgets/arpeggio.js`, `arpeggiomatrix` in `js/blocks/WidgetBlocks.js` |
| `plugins/camera/` | `camera`, `video` and `stop media` in `js/blocks/MediaBlocks.js` |
| `plugins/chord-builder/` | `js/widgets/chordbuilder.js`, `chordbuilder` in `js/blocks/WidgetBlocks.js` |
| `plugins/code/` (the `mouse` method names, like `playNote`, `setXY` and `penUp`; the console and its resizing divider, the marked problem line, the example scale program, and the code map of which stacks call which actions) | `js/js-export/interface.js`, `js/widgets/jseditor.js`, `js/js-export/samples/sample.js`, `js/widgets/CallGraphAnalyzer.js`, `js/widgets/CallGraphLayout.js`, `js/widgets/CallGraphWidget.js` |
| `plugins/data/` | `js/blocks/HeapBlocks.js`, `js/blocks/DictBlocks.js`, `js/turtleactions/DictActions.js`; `LoadHeapFromAppBlock` and `SaveHeapToAppBlock` in `js/blocks/ProgramBlocks.js` |
| `plugins/drums/kit.ts` | `DRUMNAMES` in `js/utils/synthutils.js` |
| `plugins/ensemble/` | `js/blocks/EnsembleBlocks.js` |
| `plugins/export-abc/` | `js/abc.js` |
| `plugins/export-abc/blocks/`, `plugins/export-lilypond/blocks/`, `plugins/export-musicxml/blocks/`, `plugins/export-svg/blocks/`, `plugins/score/blocks/record-notation.ts` (saving a file while a program runs, leaving out the background, and recording notation) | `RecordNotationBlock`, `SaveABCBlock`, `SaveLilypondBlock`, `SaveMxmlBlock`, `SaveSVGBlock` and `NoBackgroundBlock` in `js/blocks/ExtrasBlocks.js`; `recordingNotation` in `js/turtle-singer.js` |
| `plugins/export-video/` (the live recording: `recording-state.ts`, `record-sources.ts`, `live-recorder.ts`) | `js/activity/recorder.js` (filming the whole tab with its sound or only the canvas, a WebM file from MediaRecorder in 200 ms pieces, saving when sharing ends, an empty recording saving nothing, and stopping the tracks after) |
| `plugins/sound/tone-capture.ts` | `recordCanvasOnly` in `js/activity/recorder.js` (the sound going to the speakers sent into a `MediaStreamDestination`, so a canvas recording has its sound) |
| `plugins/export-lilypond/` | `js/lilypond.js`; the author, dedication, copyright, tagline, MIDI and guitar tablature options from `saveLYFile` in `js/SaveInterface.js` and `LILYPONDHEADER` in `js/lilypond.js` |
| `plugins/import-old-project/` | the save file format of `js/SaveInterface.js` (`prepareHTML`) and `extractProjectDataFromHTML` in `js/utils/utils.js`; the block names and docks of `js/blocks/*.js`; the chord names of `CHORDNAMES`, the interval ratios of `INTERVALVALUES` (`js/utils/musicutils-constants.js`) and the temperament names of `PreDefinedTemperaments` (`js/utils/musicutils-temperament.js`); the tool block shapes of `cypress/fixtures/*-minimal.tb` in its tests |
| `plugins/lego-scanner/brick-colors.ts`, `scan-picture.ts` | `_getColorFamily` and `_rgbToHsl` in `js/widgets/legobricks.js` (the colour families by hue, saturation and lightness, and a cell that is not the background colour plays); the eye dropper that picks the background from `js/widgets/LegoBricksEyeDropper.js` |
| `plugins/lego-scanner/` live camera and zoom (`tools/use-live-camera.ts`, `zoom-picture.ts`, `tools/zoom-control.tsx`) | `_startWebcam`, `_stopWebcam` and the Capture button in `js/widgets/LegoBricksMedia.js` (live video under the grid read frame by frame, Capture keeping the frame on screen, letting go of a camera that answers after it was replaced); the zoom from 10% to 300% with − and + buttons, a slider and the percent in `js/widgets/LegoBricksLayout.js` (here the scan reads the picture as zoomed) |
| `plugins/lego-scanner/scan-image.ts` | `_generateColorVisualization` in `js/widgets/LegoBricksVisualization.js` (a PNG of the scan with each row's name, saved as a download) |
| `plugins/lego-scanner/tools/note-grid.tsx` (the sweep line) | The moving scan line of `js/widgets/LegoBricksPlayback.js` (a line that crosses the grid column by column while the notes play) |
| `plugins/camera/live-stream.ts` | `_startWebcam` and `_stopWebcam` in `js/widgets/LegoBricksMedia.js` (asking for the camera with `getUserMedia` and stopping every track after) |
| `plugins/logic/blocks/number.ts`, `text.ts` | `js/blocks/NumberBlocks.js`, `js/blocks/MediaBlocks.js` |
| `plugins/logic/blocks/round.ts` (a half rounds away from zero) | `int` in `js/blocks/NumberBlocks.js`, `doInt` in `js/utils/mathutils.js` |
| `plugins/logic/blocks/round-up.ts`, `sin.ts`, `cos.ts`, `tan.ts`, `asin.ts`, `acos.ts`, `atan.ts`, `to-degrees.ts`, `to-radians.ts`, `pi.ts`, `e.ts` | `plugins/maths.json` |
| `plugins/media/` | `js/blocks/MediaBlocks.js` |
| `plugins/meter-tool/` | `js/widgets/meterwidget.js` |
| `plugins/mic/` | `loudness` and `pitch` in `js/blocks/SensorsBlocks.js` |
| `plugins/mode-wheel/` | `js/widgets/modewidget.js`; the 5 to 55 equal steps, the .scl and JSON export and import, and landing a .scl file on the wheel's steps or the fewest that fit from `_findEdoSteps`, `_exportScl`, `_exportJson` and `_importFile` there; the tunings made of ratios in the tuning list from `_edoOptions`, and each tuning's remembered mode from `_edoNoteCache` |
| `plugins/music/modes-service.ts` (modes in other numbers of equal steps, counted by fifths) | `getModePattern` in `js/utils/musicutils-modecore.js` |
| `plugins/music-keyboard/` | `js/widgets/musickeyboard.js` |
| `plugins/music/` | `js/blocks/PitchBlocks.js`, `RhythmBlocks.js`, `OrnamentBlocks.js`, `ToneBlocks.js`, `IntervalsBlocks.js`, `VolumeBlocks.js` (the volume holders and the dynamics ppp to fff), `js/turtleactions/MeterActions.js`, `RhythmActions.js`, `ToneActions.js` |
| `plugins/music/modes.ts`, `chords.ts`, `blocks/interval-name.ts` | `PITCH_COLLECTIONS`, `PITCH_COLLECTION_ALIASES`, `CHORDNAMES`, `INTERVALVALUES` in `js/utils/musicutils-constants.js`, `CHORDVALUES` in `js/utils/musicutils-modecore.js` |
| `plugins/music/interval-words.ts` | `SEMITONETOINTERVALMAP` in `js/utils/musicutils-i18n.js` |
| `plugins/music/count-notes.ts`, `blocks/note-count.ts`, `blocks/note-values-sum.ts`, `blocks/note-count-inside.ts`, `blocks/note-values-sum-inside.ts` | `NoteCounterBlock` and `NoteCounterBlock2` in `js/blocks/MeterBlocks.js`, `Singer.noteCounter` and `Singer.numberOfNotes` in `js/turtle-singer.js` |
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
| `plugins/sampler/` | `js/widgets/sampler.js`; the live microphone tuner and the waveform from `js/widgets/SamplerTuner.js` and `js/widgets/SamplerCanvas.js` |
| `plugins/save-points/` | the idea of marking a moment, and asking what changed, in `js/gitDropdown.js` (kept in the browser, with no server) |
| `plugins/score/` | `js/abc.js`, `js/lilypond.js`, `DRUMNAMES` in `js/utils/synthutils.js` |
| `plugins/score/general-midi.ts` | `MIDI_INSTRUMENTS` and `DRUM_MIDI_MAP` in `js/utils/musicutils-constants.js` |
| `plugins/sensors/` | `js/blocks/SensorsBlocks.js` |
| `plugins/sound/` | `js/utils/synthutils.js` (instruments, volume curve, synths, the YIN pitch finder), `js/turtle-singer.js` |
| `plugins/statistics/` | `js/widgets/statistics.js`, `js/rubrics.js` |
| `plugins/status/` | `js/widgets/status.js` |
| `plugins/temperament/` | `js/widgets/temperament.js` (its Create new temperament, JSON export and import, and named custom temperaments), `editMenus` and the preview of `js/widgets/TemperamentUI.js`, `parseSclFile` in `js/utils/tuningformats.js` |
| `plugins/music/named-temperaments.ts` | the named custom temperaments of `addTemperamentToDictionary` and `updateTemperaments` in `js/utils/musicutils-temperament.js` |
| `plugins/tempo-tool/` | `js/widgets/tempo.js` |
| `plugins/timbre/` | `js/widgets/timbre.js` |
| `plugins/tour/slides.ts` | `HELPCONTENT` in `js/turtledefs.js` (told in our words) |
| `plugins/turtle/curves.ts` | `_estimateBezierSteps` in `js/turtle-painter.js` (the bezier step count) |
| `plugins/turtle/pen-color-part.ts` | `GetColorComponentBlock` in `js/blocks/SensorsBlocks.js` |
| `plugins/turtle/settings.ts` | `WRAP` in `js/toolbar-ui.js` and the wrap choice in `js/turtle-painter.js` (wrapping at the edges is on by default) |
| `plugins/turtle/turtle-keys.ts`, `blocks/get-value.ts`, `blocks/set-value.ts` | `GetDictBlock2`, `SetDictBlock2` and `TurtleKeyBlock` in `js/blocks/DictBlocks.js`, `_GetDict` and `SetDictValue` in `js/turtleactions/DictActions.js` |
| `plugins/turtle/turtle-dragging.ts`, `start-places.ts`, `plugins/stage/sprite-drag.ts` | the turtle `pressmove` drag while not running in `js/turtles.js`; a start block's saved `xcor`, `ycor` and `heading` in `js/project-manager.js` and `addTurtleStageProps` in `js/turtles.js` |
| `plugins/stage/clear-button.tsx`, `clear-question.ts`, `view-menu.tsx`, `grid-menu.ts`, `plugins/music/staff-choices.ts` | the stage's Clear and Grid buttons in `js/turtles.js`; `_allClear` in `js/activity.js` and its confirmation in `js/activity/clear-confirmation.js`; the grid list of `piemenuGrid` in `js/piemenus.js` and `js/activity/grid-controller.js` |
| `plugins/web-links/` | `ReturnToURLBlock` in `js/blocks/ActionBlocks.js`; `OpenProjectBlock` and `OpenPaletteBlock` in `js/blocks/ProgramBlocks.js`; the `inurl` and `outurl` links of `js/project-manager.js` |

## Planet's server

The files in `server/git-planet/` are a port of the **Music Blocks Git backend**, © Sugar Labs and contributors,
<https://github.com/sugarlabs/musicblocks-git-backend>. Its README says it is licensed under the AGPL
(<https://www.gnu.org/licenses/agpl-3.0.en.html>); the repo has no licence file of its own, and its `package.json`
says ISC. We use it under the AGPL, the same as this app. The tests in `server/tests/git-planet/` are ported from its
Jest tests.

- **Kept:** every route's path and answers, the folders (`config`, `controllers`, `middleware`, `routes`, `services`),
  owner keys hashed into `metaData.json`, the rate limits, the SQLite list with its FTS5 search, and likes.
- **Changes:** the code was rewritten in this app's TypeScript style, split into smaller files and functions, with
  kebab-case file names. Its `utils` folder is `lib/`. SQLite is Node's own `node:sqlite` instead of better-sqlite3;
  dotenv, uuid, fs-extra, simple-git (now the `git` program), Swagger and YAML were dropped. The parts that only
  served projects moved from the old Planet (numeric `planetId` names, thumbnails kept in SQLite, `isMigrated`) were
  left out, and so was the old app's name in the metadata and in report issues. Every GitHub call now goes through
  one interface, with our own local stand-in for GitHub as the default.

### Planet's front end

`plugins/planet/` ports the Music Blocks Planet and Git menu front end, from the Music Blocks repo above:
`planet/js/ServerInterface.js`, `Publisher.js`, `ProjectStorage.js`, `OfflineCommitManager.js`, `Planet.js`,
`js/gitDropdown.js`, `js/gitTutorial.js`, and the `id`, `repo` and `run` links of `js/project-manager.js`. Its tests in `plugins/planet/tests/` are ported from their Jest tests.

- **Kept:** the routes it calls and what it sends, owner keys kept in the browser by repo, the anonymous id for likes,
  the order and tag lists, Track my project, saving a moment, Time travel with going back and undoing changes, the
  unsaved-changes question, remix with credit, offline drafts with a cap of 5 that sync when the browser is back
  online, and the four tutorial steps.
- **Changes:** rewritten as React views and small TypeScript files in this app's style and words. Drafts live in
  their own IndexedDB store. Branches, remixing with history and offering changes, which the old menu never showed,
  are new.

## The AI server

Parts of `server/ai/` are ports of three Sugar Labs projects, rewritten in this app's TypeScript style. Each is
used under its licence; GPL-3.0-or-later code may be combined with this AGPL-3.0-or-later app.

- **mb-server-ai**, © Sugar Labs and contributors, <https://github.com/sugarlabs/mb-server-ai>, AGPL-3.0-or-later.
  - **Kept:** the block knowledge and its BM25 search with its synonyms and translated words (`knowledge.py`),
    reading a project as indented text with a heading for each stack and runs of notes on one line, and its checks
    for common mistakes (`project.py`), the assistant's rules, style for writing a project, "Try it
    yourself" line, offer to make a change, and borrowing from another project (`assistant.py`, `widgets.py`), the
    child-safety rules, the checked places to learn more and the dropping of made-up links, and the limits per
    caller a minute and a day and for everyone a day (`limits.py`).
  - **Changes:** the knowledge is built from this app's own blocks, their English words and its example projects,
    not the old app's; the model writes the app's code language instead of a block tree; links come back apart from
    the words; Bedrock is reached through the same OpenAI-style call as every other provider.
- **reflection-engine**, © 2026 Shubham Sharma, <https://github.com/sugarlabs/reflection-engine>, GPL-3.0-or-later.
  - **Kept:** its rules for a reflection talk that only asks (no praise, no grading, no answers, the child's words as
    data, one line each), the one model call a turn with its reads of the child, the output check, the ladder for a
    stuck child, the offer to stop, the extension, the question about next time and its verbatim answer, and the
    floor request. Its pytest tests were ported to Vitest in `server/tests/ai/`.
  - **Changes:** the turn kinds and reads are kebab-case words in camelCase fields; a talk carries the project's
    blocks and the chosen mentor as the kind of work; pictures are left out; the short note at the end of a talk is
    this app's own.

## Editing one project together

Several people editing one project in a live room is adapted from **ProseMirror**'s collaborative editing,
© Marijn Haverbeke and others, used under the MIT licence below.

| Our files | Adapted from |
| --- | --- |
| `base/program/src/shared-steps.ts` | `src/collab.ts` in <https://github.com/ProseMirror/prosemirror-collab> (commit `7736c6c`) |
| `plugins/rooms/room-connection.ts` | `src/collab/client/collab.js` in <https://github.com/ProseMirror/website> (commit `a16b4ec`) |
| `server/rooms/step-history.ts`, `server/rooms/steps.ts` | `src/collab/server/instance.js` in the same website repo (the numbered steps, the version check and the capped history) |

**Changes:** rewritten in TypeScript in this app's style, for this app's edit steps and project instead of a text
document. The app drops a waiting step that no longer fits. The server never applies or understands a step, answers
a retry, and drops old steps only once a snapshot holds them. The document schema, comments, saving to disk,
counting users by address and long polling were left out.

```text
Copyright (C) 2015-2017 by Marijn Haverbeke <marijn@haverbeke.berlin> and others

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

## QR codes

The QR code maker in `plugins/qr-code/` (`code-sizes.ts`, `code-bytes.ts`, `error-correction.ts`, `code-grid.ts`,
`fixed-marks.ts`, `flip-patterns.ts` and `make-qr-code.ts`) is adapted from `typescript-javascript/qrcodegen.ts` of
the **QR Code generator** by Project Nayuki, <https://www.nayuki.io/page/qr-code-generator-library>, used under the
MIT licence below.

**Changes:** rewritten as small functions in this app's TypeScript style. Only what a link needs is left: plain bytes,
one level of error correction (Medium) and the smallest size that fits. How hard each pattern is to read is counted on
rows and columns written as text.

```text
Copyright (c) Project Nayuki. (MIT License)
https://www.nayuki.io/page/qr-code-generator-library

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
the Software, and to permit persons to whom the Software is furnished to do so,
subject to the following conditions:
- The above copyright notice and this permission notice shall be included in
  all copies or substantial portions of the Software.
- The Software is provided "as is", without warranty of any kind, express or
  implied, including but not limited to the warranties of merchantability,
  fitness for a particular purpose and noninfringement. In no event shall the
  authors or copyright holders be liable for any claim, damages or other
  liability, whether in an action of contract, tort or otherwise, arising from,
  out of or in connection with the Software or the use or other dealings in the
  Software.
```

## Planet's accounts

| Our files | Rewritten from |
| --- | --- |
| `server/git-planet/services/sessions.ts`, `check-password.ts`, `accounts.ts`, `lib/guess-limits.ts`, `controllers/account.ts` | `lib/server/session.ts`, `rate-limit.ts`, `user.ts` and the sign-up, sign-in and settings actions of **Lucia**'s email and password example, © 2024 pilcrowOnPaper and contributors, <https://github.com/lucia-auth/example-nextjs-email-password-2fa>, 0BSD |
| `makeRecoveryCode` in `server/git-planet/lib/secret-codes.ts` | `generateRandomId` in `code/auth_session.ts` of **Lucia**, © 2026 pilcrowonpaper, <https://github.com/lucia-auth/lucia>, 0BSD |
| `server/git-planet/lib/easy-passwords.txt` | `Passwords/Common-Credentials/xato-net-10-million-passwords-10000.txt` and `-100000.txt` of **SecLists**, © 2018 Daniel Miessler, <https://github.com/danielmiessler/SecLists>, used under the MIT licence, whose words are those under "Editing one project together" |

**Changes:** a username instead of an email, a token in a header instead of a cookie, scrypt instead of Argon2, the
recovery code opens the account by itself, and the same answer for an unknown name and a wrong password. The list of
passwords keeps the first 2000 of 8 characters or more, without rude words and without those made of digits only.

## The intro's title font

The intro plugin draws its 3D title with **Helvetiker Bold**, the `helvetiker_bold.typeface.json` font that ships
with three.js (`three/examples/fonts/`). It is bundled into the intro's own code, unchanged. Helvetiker is made from
the MgOpen typefaces, © 2004 MAGENTA Ltd., under the MgOpen licence: the fonts may be copied and shared, also as part
of a larger package, as long as the copyright and this permission notice go with them; changed fonts must not carry
the name "MgOpen"; the fonts must not be sold on their own. They come "as is", without warranty of any kind. The full
licence is the `LICENSE` file in that folder of three.js.

## Translations

Some of the words in each `text/<language>.json` file other than English, British English, Spanish and Arabic
come from the human translations of Music Blocks (its `po/*.po` files), used under AGPL-3.0-or-later. They were
copied into this app's text files, matched by their English words, and later corrected where the meaning was wrong
for this app. The rest were written for this app. The Spanish, Hindi and Japanese words of `plugins/lessons/` were
written with the Music Blocks lesson translations (`js/practiceLessons/practiceLessons.<es|hi|ja>.json`) as a
reference. Thank you to everyone who translated them:

- **Aymar aru** (`ay`, from `po/ayc.po`): Edgar Quispe Chambi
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
- **にほんご** (`ja-kana`, from `po/ja-kana.po`): Devin Ulibarri; Sachiko Nakajima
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
