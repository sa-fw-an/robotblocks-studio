# Release

Only maintainers make releases. A release is a version number and a git tag on `main`.

## Version numbers

`major.minor.patch`, like `0.8.7`.

| Raise | When |
|---|---|
| patch (`0.8.7` → `0.8.8`) | fixes and small additions |
| minor (`0.8.7` → `0.9.0`) | a new feature users will notice |
| major | not before `1.0.0` |

## Steps

1. Start from a clean `main`:

   ```sh
   git status
   ```

2. Run every check:

   ```sh
   pnpm check
   pnpm build
   pnpm test:e2e
   ```

   All must pass. Don't release with a failing test.

3. Set the version in `apps/studio/package.json`. A test checks that saved projects and **Help › About** show the same number.

4. Commit it on its own:

   ```sh
   git commit -am "chore(studio): set the app version to 0.8.8"
   ```

5. Tag it, with one line that says what the release brings:

   ```sh
   git tag -a v0.8.8 -m "v0.8.8: one line about what this release brings"
   ```

## While you work, and before a release

| When | Run |
|---|---|
| after each small change | the tests for the part you touched |
| before each commit | `pnpm check` |
| before a release | `pnpm check`, `pnpm build`, `pnpm test:e2e` |
