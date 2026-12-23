# RobotBlocks Studio: rules for every agent

RobotBlocks Studio is a block-based app to make music and drawings in the browser: you snap blocks together and press Play. The base is small and every feature is a plugin. Steps 0 to 6 are built: the base, the block editor, saving and offline use, the music, drums, drawing and logic plugins, screen readers, many languages with right to left, phones and big projects, the tools and exporters, and the extras (sensors, media, data, ensemble, presets, the tour and My Blocks). Since then came the Live score and Code tools, lessons, save points, the intro, the Guide, and Ask (AI), Planet (sharing) and Live room (editing together), which use the optional server. The licence is AGPL-3.0-or-later (`LICENSE`). Where copied files come from is in `NOTICE.md`.

**The owner of this project is learning to code.** They read and review every change. Write code a beginner can follow from top to bottom. When in doubt, choose the plainer way.

## Where things are

| Path | What |
|---|---|
| `CONTRIBUTING.md` | Set up, make a change, commit. |
| `handbook/README.md` | Start here. One how-to page per task: add a plugin, add a block, test, release. |
| `handbook/words.md` | One word for one thing. Use these exact words in code, tests and docs. |
| `handbook/no-slop.md` | These rules with good and bad examples. |
| `base/AGENTS.md`, `plugins/AGENTS.md`, `apps/studio/AGENTS.md` | More rules for each area. |
| `server/README.md` | The optional local server: how to run it and add a server feature. |

Code lives in `apps/studio`, `base/*` and `plugins/*`. The optional local server lives in `server/`.

The maintainer also keeps design notes in `docs/`, which is not in the repo. If you have it, read the doc for the part you are changing too, but never cite it in the repo. `docs/pages/` is the illustrated guide: **local files only, never publish it online.**

## Before you write code

1. Read the handbook page for your task. If it doesn't answer your question, stop and ask. Don't invent a design.
2. Make the smallest change that does the job. One change, one idea.
3. Search first (`rg`). Reuse what already exists.

## Simple code

- Write the plainest code that works. No clever tricks, no metaprogramming, no home-made frameworks.
- Build only what is needed now. No options, flags, layers or abstractions that today's code doesn't use. Copying three lines is fine. Make a helper when the third real use appears.
- Keep pieces small. A function does one thing and fits on one screen (aim for 40 lines or fewer). A file holds one idea (aim for 300 lines or fewer).
- Names say what a thing is: `noteLength`, not `nl`, `data2` or `tmp`. Yes/no values read like questions: `isRunning`, `hasMouth`. Use the words in `handbook/words.md`. Code uses American spelling (`color`).
- Prefer plain data and plain functions. Use a class only when something really keeps state and behaviour together.
- Return early instead of nesting. No more than 3 levels of nesting.
- Name your numbers: `const LOOK_AHEAD_SECONDS = 0.1`, defined once, in the file that owns it.
- TypeScript is strict. No `any`. No `as` casts to quiet the compiler, except at a checked boundary (a file, user input), with a one-line reason.

## No slop

- No dead code, no commented-out code, no unused exports, no `TODO` without an issue link.
- No checks for things the types already rule out. Check input only at the edges: files, user input, data from another plugin.
- Don't catch an error you can't handle. No empty `catch`. No `catch` that only logs and carries on. Let the error reach the part that owns it (for example, the engine turns a block's error into a red block).
- No `console.log` left behind. The base writes to the console in one place only: its dev-only logger, `base/engine/src/dev-log.ts`, which shows a crashed block's error with its trace while developing.
- No wrapper that only calls another function. No grab-bag files called `utils`, `helpers` or `manager`. Name a file after what it does.
- The server (`server/`) uses Node's built-in parts and only these libraries: express, express-rate-limit, cors, octokit, and jsonwebtoken (only in `server/git-planet/`). Nothing outside `server/` imports it or them, and it imports nothing from the app. Lint checks this.
- No new library without a written reason and the owner's OK. Allowed today: React, Tone.js (only inside the `sound` plugin), zustand (only for editor view state), fflate (zip files), vite-plugin-pwa and its Workbox parts (only in `apps/studio`), mediabunny (only inside the `export-video` plugin), three.js (only inside the `intro` plugin, loaded only when the intro plays), express, express-rate-limit, cors and octokit (only in `server/`), jsonwebtoken (only in `server/git-planet/`).
- Dev tools (only on our computers and in CI): Vite with @vitejs/plugin-react, Vitest, Playwright, ESLint with typescript-eslint, Prettier, commitlint, lefthook, dependency-cruiser, jscpd, knip, markdownlint-cli2. Also allowed, added when a step needs them: React Testing Library with happy-dom (editor tests, Step 2), @axe-core/playwright (accessibility checks), rollup-plugin-visualizer (bundle size check).
- Don't reformat, rename or "tidy" code outside your task.
- No compatibility shims for versions that don't exist yet.

## Comments

- Default to no comment. Good names and small functions already say *what* the code does.
- Write a comment only for *why*: a reason that isn't obvious, a browser quirk, a rule a reader must keep. Say the reason itself in plain words: `// Use the raw audio time, not Tone.now(), so notes stay on the beat.`
- Never point to a section or decision number of the design notes, like `07 section 3.1` written with a section sign, or `D72`. Readers of the repo can't open them. Lint stops section signs.
- One line. Two at most. No banner blocks, no `// =====` dividers, no ASCII art.
- Never restate the code (`// add 1 to i`), the types (`@param name the name`) or the history (`// new version`, `// fixed by X`). History belongs in git.
- Each public export of `@rbs/plugin-api`, and each function in a plugin's `services.ts`, gets one short doc line saying what it is for.
- When you change code, fix or delete the comments next to it.

## Architecture rules (lint checks most of these)

- Each base layer imports only the layers below it: Plugin API → Kernel → Program → Engine → App. The base never imports a plugin and never uses a feature word. Lint fails the build on these whole words (and their plurals) inside any name, text or comment in `base/`: note, pitch, tempo, beat, turtle, drum, instrument, music, broadcast. So `noteLength` fails, but `heartbeat`, `notebook` and the browser's `BroadcastChannel` pass.
- A plugin imports only: `@rbs/plugin-api`, its own files, allowed libraries, and `import type` from another plugin's `services.ts`.
- Plugins talk to each other through **services** ("do this for me") and **messages** ("this happened"). Nothing else.
- The base reaches plugins through the `api` object (in `start` and the run hooks) and the `ctx` object (in a block's `run`).
- Change the project only with **edit steps**. Nothing else writes project data.
- No `Math.random()`: use `ctx.random()`. No `Date.now()`, `setTimeout` or `setInterval` for program timing: use the clock. Lint checks this in `base/engine/` and in plugin `blocks/` folders; other UI code may use page timers. The one timer that wakes the engine lives in `apps/studio` and is handed to the engine; it never decides when a block runs.
- No colour values outside a plugin's `colors.ts` and the base's theme files. No words shown to users outside `text/` files.
- Project files and presets are data. Never run, eval or inject anything from them.
- A released name (block, slot, mouth, setting) never changes. A rename is a new name plus an upgrade step.

## Tests

- Every change comes with a test that fails without it. Test what a user or another plugin can see, not private details.
- Keep tests short: set up, do one thing, check. One idea per test. Name tests as sentences: `"repeat runs its mouth 4 times"`.
- Never weaken or delete a test to make it pass. Never update a golden trace without saying why in the change description.

## Docs

- If your change alters a rule in the handbook, a README or an `AGENTS.md`, update it in the same change. If code and docs disagree, stop and fix one of them.
- Write in plain words. Short sentences. Explain a word before you use it. One word for one thing (`handbook/words.md`).

## Commits

- Message: `type(scope): summary`, like `feat(engine): add pause`. Types: `feat`, `fix`, `docs`, `test`, `refactor`, `build`, `ci`, `chore`. Scope: a folder in `apps/`, `base/` or `plugins/`, or `server`, `repo`, `docs`, `ci`, `deps`. Summary: 72 characters or fewer, small first letter, no full stop.
- One commit, one idea. Every commit must stand on its own.
- Two long-lived branches: `develop` collects work, `main` holds only releases. Don't commit to either directly. The one exception is the catch-up after a release (`handbook/release.md`).
- Make a branch from `develop`, then open a pull request into `develop`. Merge it once CI passes, with a plain merge, never squashed or rebased.
- A release is a pull request from `develop` into `main`. CI runs only the quick checks; the browser tests run on the maintainer's computer before each release. Steps: `handbook/release.md`.
- Never skip the hooks (`--no-verify`). Never switch a check off to make it pass. How to commit: `CONTRIBUTING.md`.
- `docs/` and `Context/` are local only and never committed.

## Before you say you're done

- [ ] Could a beginner read every file you touched from top to bottom and follow it?
- [ ] Did you add anything that nothing uses yet? Remove it.
- [ ] Does any comment say what the code already says? Remove it.
- [ ] Did you touch anything outside the task? Undo it.
- [ ] Is every new word in `handbook/words.md`, and every changed rule in its page?
- [ ] Does `pnpm check` pass? Say exactly what you ran and what it printed.
