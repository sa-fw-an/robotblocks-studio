# RobotBlocks Studio

A block-based app to make music and drawings in the browser: snap blocks together and press Play. The base is small and every feature is a plugin.

The licence is AGPL-3.0-or-later (`LICENSE`). Where some example projects, translations and sounds come from is in `NOTICE.md`.

## Start

You need Node 26 and pnpm 10.

```sh
pnpm install     # also sets up the git hooks
pnpm check       # format, types, lint and unit tests
pnpm build       # builds the app into apps/studio/dist
pnpm test:e2e    # opens the built app in Google Chrome, which must be installed
```

Some plugins, like sharing projects, need the small local server in [server/](server/README.md). Start it with `pnpm server`. The app works without it.

The live app is at <https://rbs.safwansayeed.in>. Each release puts a new version there.

## How we work

Start with [CONTRIBUTING.md](CONTRIBUTING.md). The how-to pages are in the [handbook](handbook/README.md), and the code rules are in [AGENTS.md](AGENTS.md).

Commit messages look like `type(scope): summary`, for example `feat(engine): add pause`.

| Part | Allowed |
|---|---|
| type | `feat`, `fix`, `docs`, `test`, `refactor`, `build`, `ci`, `chore` |
| scope | a folder name in `apps/`, `base/` or `plugins/`, or `server`, `repo`, `docs`, `ci`, `deps` |
| summary | 72 characters or fewer, small first letter, no full stop |

A git hook refuses a commit that breaks these rules.

Work goes into `develop` through pull requests. A release is a pull request from `develop` into `main`, and merging it puts the app online. CI checks every pull request. How it all fits: [handbook/ci-and-deploy.md](handbook/ci-and-deploy.md). Taking over the project: [handbook/hand-over.md](handbook/hand-over.md).
