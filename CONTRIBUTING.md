# Contributing

Thanks for helping. This page gets you from a fresh clone to your first commit.

If you are an AI agent, read [AGENTS.md](AGENTS.md) too. It has the rules every change must follow.

## Set up

You need Node 26 and pnpm 10.

```sh
pnpm install     # installs everything and sets up the git hooks
pnpm check       # format, types, lint and unit tests: all must pass
```

To see the app while you work, start the dev server at <http://localhost:5173>:

```sh
pnpm --filter @rbs/studio dev
```

To see it as people get it, build it and open the preview at <http://localhost:4173>:

```sh
pnpm build
pnpm --filter @rbs/studio preview
```

Some plugins, like sharing projects, need the small local server. Start it with `pnpm server`; how it works is in [handbook/server-backed-plugins.md](handbook/server-backed-plugins.md).

## Find your task in the handbook

The [handbook](handbook/README.md) has one short page for each kind of change: add a plugin, add a block, use another plugin, change the UI, write an importer, test, release. Read the page for your task before you write code.

## Make a change

1. Make a branch from `develop`:

   ```sh
   git switch develop
   git pull
   git switch -c feat/my-change
   ```

2. Make the smallest change that does the job. One change, one idea.
3. Add a test that fails without your change.
4. Run the tests for the part you touched:

   ```sh
   pnpm vitest run plugins/my-plugin
   ```

5. Run everything before you commit:

   ```sh
   pnpm check
   ```

6. Commit. The git hooks format and lint your files, and check the commit message.
7. Push the branch and open a pull request into `develop`. Before the push, a hook runs the type check and the tests your change touches. CI checks the commit messages, and runs format, types, lint, unit tests and the build. Once CI passes, merge it with **Create a merge commit** (squash and rebase are off). How CI works: [handbook/ci-and-deploy.md](handbook/ci-and-deploy.md).

## Commit messages

```text
type(scope): summary
```

| Part | Allowed |
|---|---|
| type | `feat`, `fix`, `docs`, `test`, `refactor`, `build`, `ci`, `chore` |
| scope | a folder name in `apps/`, `base/` or `plugins/`, or `server`, `repo`, `docs`, `ci`, `deps` |
| summary | 72 characters or fewer, small first letter, no full stop |

Examples:

```text
feat(turtle): add a set-pen-size block
fix(music): keep a tie across a bar line
test(logic): check repeat 0 never runs its mouth
```

One commit, one idea. Every commit must pass `pnpm check` on its own.

**Don't** skip the hooks with `--no-verify`. **Don't** switch off a check to make it pass. Fix the code.

## Before you open a pull request

- [ ] `pnpm check` passes. Paste what you ran and what it printed.
- [ ] A beginner can read every file you touched from top to bottom.
- [ ] Nothing you added is unused.
- [ ] No comment says what the code already says.
- [ ] Nothing outside your task changed.
- [ ] Your plugin's README says what changed.

The full list is in [handbook/no-slop.md](handbook/no-slop.md).

## Licence

The project is AGPL-3.0-or-later ([LICENSE](LICENSE)). By contributing, you agree your work is shared under the same licence. If you copy a file from another project, say where it came from in [NOTICE.md](NOTICE.md).
