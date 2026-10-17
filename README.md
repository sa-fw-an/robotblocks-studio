# RobotBlocks Studio

A fresh rebuild of [Music Blocks](https://github.com/sugarlabs/musicblocks): snap blocks together to make music and drawings, in the browser. The base is small and every feature is a plugin.

Nothing is built yet.

## Start

You need Node 26 and pnpm 10.

```sh
pnpm install     # also sets up the git hooks
pnpm check       # format, types, lint and unit tests
pnpm test:e2e    # opens the app in a real browser
```

## How we work

The code rules are in [AGENTS.md](AGENTS.md).

Commit messages look like `type(scope): summary`, for example `feat(engine): add pause`.

| Part | Allowed |
|---|---|
| type | `feat`, `fix`, `docs`, `test`, `refactor`, `build`, `ci`, `chore` |
| scope | a folder name in `apps/`, `base/` or `plugins/`, or `repo`, `docs`, `ci`, `deps` |
| summary | 72 characters or fewer, no full stop at the end |

A git hook refuses a commit that breaks these rules. CI checks every commit again. Pull requests are merged with a plain merge, never squashed, so every commit lands on `main` as it is.
