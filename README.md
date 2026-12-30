# RobotBlocks Studio

A block-based app to make music and drawings in the browser: snap blocks together and press Play.

Try it at <https://rbs.safwansayeed.in>. Nothing to install, and no account.

## What you can make

- **Music:** notes, rhythms, chords, keys, meters and tunings, played by instruments, synths and drums, or by a sound you record.
- **Drawings:** a turtle for each stack of blocks moves over the stage and draws, in time with the music. They can also react to each note and drum.
- **Programs and games:** loops, choices, variables, actions and broadcasts, with blocks that react to the keyboard, the mouse, the microphone and the camera.

## What is in the app

- **A quick start:** pick Starter, Music, Art or Studio, and its blocks and tools show first. There are example projects, guided lessons, a tour, and a Guide in Help.
- **Tools that make blocks for you:** Phrase maker, Rhythm maker, Music keyboard, Hum to blocks, Chord builder and more.
- **Tools to play with your song:** the Song timeline shows it from left to right, so you can move, copy and repeat its parts. Play along lets you play its notes on a piano, Sing-along lights its words, and the Mixer sets how loud each part is. Groove makes the whole song swing. Any block can play the song from there, or loop its part.
- **Tools that show what a program does:** Live score draws it as sheet music while it plays. Code shows the blocks as JavaScript, which you can edit and turn back into blocks.
- **Files:** open MIDI, ABC and MusicXML music. Save sound (WAV), video (MP4), pictures (PNG, SVG), sheet music (ABC, LilyPond, MusicXML), MIDI, or a web page that plays the project.
- **Your work stays with you:** projects are kept in your browser. Save points keep older copies, and a deleted project can be restored for 30 days.
- **For many people:** many languages, right to left too, with keyboard control, screen reader support, a high-contrast theme and a phone layout. You can install the app and use it offline.

Three features need the optional server below:

- **Ask AI** answers questions, makes or changes a project for you, writes tunes and talks about what you made.
- **Planet** is for sharing projects with their history, by a link or a QR code, and for putting them in playlists.
- **Live room** lets several people edit one project at the same time.

Without a server that offers them, they are hidden.

## Run it on your computer

You need Node 26 and pnpm 10.

```sh
pnpm install                         # also sets up the git hooks
pnpm --filter @rbs/studio dev        # the app at http://localhost:5173, reloads as you edit
```

Or try the built app, as people get it:

```sh
pnpm build                           # builds into apps/studio/dist
pnpm --filter @rbs/studio preview    # opens it at http://localhost:4173
```

To check a change:

```sh
pnpm check       # format, types, lint and unit tests
pnpm test:e2e    # browser tests: run pnpm build:e2e first; Google Chrome must be installed
```

## The optional server

Ask, Planet and Live room use a small server that runs on your computer. Everything else works without it.

```sh
cp server/.env.example server/.env   # once; fill in what you need
pnpm server                          # at http://localhost:8787
```

Then tell the app where it is, in `apps/studio/.env.local`, and start the app again:

```sh
VITE_RBS_SERVER=http://localhost:8787
```

More in [server/README.md](server/README.md).

## Read more

The base is small and every feature is a plugin, one folder each in `plugins/`.

- [CONTRIBUTING.md](CONTRIBUTING.md): set up, make a change, commit.
- [handbook/](handbook/README.md): one how-to page for each task, like adding a block.
- [AGENTS.md](AGENTS.md): the rules every change follows.
- [handbook/ci-and-deploy.md](handbook/ci-and-deploy.md): how a change gets online.
- [handbook/hand-over.md](handbook/hand-over.md): taking over the project.

## Licence

AGPL-3.0-or-later ([LICENSE](LICENSE)). Where some example projects, translations, sounds and code come from is in [NOTICE.md](NOTICE.md).
