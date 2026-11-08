# RobotBlocks Studio

A block-based app to make music and drawings in the browser: snap blocks together and press Play. The base is small and every feature is a plugin.

The licence is AGPL-3.0-or-later (`LICENSE`). Where some example projects, translations and sounds come from is in `NOTICE.md`.

## Start

You need Node 26 and pnpm 10.

```sh
pnpm install     # also sets up the git hooks
pnpm check       # format, types, lint and unit tests
pnpm test:e2e    # opens the app in a real browser
```

## How we work

Start with [CONTRIBUTING.md](CONTRIBUTING.md). The how-to pages are in the [handbook](handbook/README.md), and the code rules are in [AGENTS.md](AGENTS.md).

Commit messages look like `type(scope): summary`, for example `feat(engine): add pause`.

| Part | Allowed |
|---|---|
| type | `feat`, `fix`, `docs`, `test`, `refactor`, `build`, `ci`, `chore` |
| scope | a folder name in `apps/`, `base/` or `plugins/`, or `repo`, `docs`, `ci`, `deps` |
| summary | 72 characters or fewer, no full stop at the end |

A git hook refuses a commit that breaks these rules. Today there is no remote, so commits go to `main` once the hooks and `pnpm check` pass. When the repo gets a remote, CI checks every commit again, and pull requests are merged with a plain merge, never squashed, so every commit lands on `main` as it is.
