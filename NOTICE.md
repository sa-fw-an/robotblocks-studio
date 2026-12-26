# Notice

RobotBlocks Studio is free software under the GNU Affero General Public License, version 3 or later
(AGPL-3.0-or-later, see `LICENSE`). Parts of it come from the projects below, changed for this app in 2026.

## Sugar Labs

© Sugar Labs and contributors, AGPL-3.0-or-later:

- **Music Blocks**, <https://github.com/sugarlabs/musicblocks>, and its Turtle Blocks examples: example projects,
  sounds, translations, tables, pictures and code in `apps/studio/examples/`, `plugins/` and `base/`.
- **Music Blocks v4**, <https://github.com/sugarlabs/musicblocks-v4>: the pitch tests in `plugins/music/tests/pitch-maths.test.ts`.
- **Music Blocks Git backend**, <https://github.com/sugarlabs/musicblocks-git-backend>: `server/git-planet/`.
- **mb-server-ai**, <https://github.com/sugarlabs/mb-server-ai>: parts of `server/ai/`.

## Other code

| Part | From | Licence |
| --- | --- | --- |
| Reflection in `server/ai/` | **reflection-engine**, © 2026 Shubham Sharma, <https://github.com/sugarlabs/reflection-engine> | GPL-3.0-or-later |
| `base/program/src/shared-steps.ts`, `plugins/rooms/room-connection.ts`, `server/rooms/step-history.ts`, `server/rooms/steps.ts` | **ProseMirror**, © Marijn Haverbeke and others, <https://github.com/ProseMirror> | MIT, below |
| Accounts in `server/git-planet/` | **Lucia**, © pilcrowOnPaper and contributors, <https://github.com/lucia-auth> | 0BSD |
| `server/git-planet/lib/easy-passwords.txt` | **SecLists**, © 2018 Daniel Miessler, <https://github.com/danielmiessler/SecLists> | MIT, below |
| The QR code maker in `plugins/qr-code/` | **QR Code generator**, © Project Nayuki, <https://www.nayuki.io/page/qr-code-generator-library> | MIT, below |
| The intro's title font, Helvetiker Bold | **MgOpen**, © 2004 MAGENTA Ltd., as shipped with three.js | MgOpen: may be copied and shared with this notice, not sold on its own; a changed font must not be called "MgOpen" |

The MIT licence of ProseMirror, and of SecLists and QR Code generator with their own copyright lines:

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

## Translations

Some words in the `text/` files come from the translations of Music Blocks, by:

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

The recordings in `plugins/sound/samples/` and `plugins/drums/samples/` come from Music Blocks, turned into MP3 with
the silence at the start cut. These have a source of their own:

| Recordings | Source | Licence |
| --- | --- | --- |
| celeste, electric guitar, banjo, sitar, koto, dulcimer, bassoon | <https://freewavesamples.com> | <https://freewavesamples.com/about-us-license> |
| bass drum | <https://freewavesamples.com/bass-drum-1> | Not stated |
| double bass, oboe, trumpet, trombone | Philharmonia Orchestra, <https://www.philharmonia.co.uk/explore/sound_samples> | Not stated |
| xylophone | <https://audiostock.jp>, <https://freesound.org/people/Samulis/sounds/374699/> | Not stated |
| vibraphone | <https://audiostock.jp>, <https://freesound.org/people/acollier123/sounds/315698/> | Not stated |
| taiko | <https://audiostock.jp>, <https://freesound.org/people/whatsanickname4u/sounds/95624/> | Not stated |
| heavy kick, hard and soft snare, snare roll, high, mid and low tom, closed, open and pedal hi-hat, high cow bell | Sonic Pi, <https://github.com/sonic-pi-net/sonic-pi> | CC0 1.0 |
| gong | <https://freesound.org/people/qubodup/sounds/157432> | CC0 |
| raindrop | Orange Free Sounds, <http://www.orangefreesounds.com/> | CC BY-NC 4.0 |
