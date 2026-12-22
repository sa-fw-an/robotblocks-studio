# Release

Only maintainers make releases. A release is a version number and a git tag on `main`. Work collects on `develop`; `main` changes only when a release is merged into it.

## Version numbers

`major.minor.patch`, like `0.8.7`.

| Raise | When |
|---|---|
| patch (`0.8.7` → `0.8.8`) | fixes and small additions |
| minor (`0.8.7` → `0.9.0`) | a new feature users will notice |
| major | not before `1.0.0` |

## Steps

1. Start from a clean, up-to-date `develop`:

   ```sh
   git switch develop
   git pull
   git status
   ```

2. Run every check, the browser tests too. CI runs only a few of the browser tests, so this is where all of them run:

   ```sh
   pnpm check
   pnpm build
   pnpm test:e2e
   ```

   All must pass. Don't release with a failing test.

3. Make a release branch and change only `version` in `apps/studio/package.json`. Saved projects and **Help › About** read the number from there.

   ```sh
   git switch -c release/0.8.8
   git commit -am "chore(studio): set the app version to 0.8.8"
   git push -u origin release/0.8.8
   ```

4. Open a pull request from the release branch into `develop`. Merge it once CI passes.

5. Open a pull request from `develop` into `main`. CI runs the quick checks and the browser smoke test. Merge it once they pass, with a plain merge. The merge puts the app online on GitHub Pages ([ci-and-deploy.md](ci-and-deploy.md)).

6. Tag `main`, with one line that says what the release brings, and push the tag:

   ```sh
   git switch main
   git pull
   git tag -a v0.8.8 -m "v0.8.8: one line about what this release brings"
   git push origin v0.8.8
   ```

7. Bring `develop` up to date with `main`, so the next round of work starts from the release. This pushes to `develop` directly, so only a repo admin can do it:

   ```sh
   git switch develop
   git pull
   git merge --ff-only origin/main
   git push
   ```

   Right after a release this only moves `develop` forward, so both branches point at the same commit.

## While you work, and before a release

| When | Run |
|---|---|
| after each small change | the tests for the part you touched |
| before each commit | `pnpm check` |
| before a release | `pnpm check`, `pnpm build`, `pnpm test:e2e` |
