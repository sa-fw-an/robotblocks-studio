# CI and deploy

How changes are checked on GitHub, and how the app goes online.

## Branches

| Branch | What it holds |
|---|---|
| `develop` | Work in progress. The default branch. Every pull request goes here. |
| `main` | Released versions only. Its only pull requests come from `develop`. |
| your branch | One change. Made from `develop`, deleted after its pull request is merged. |

After each release, `develop` catches up with `main` (step 7 of [release.md](release.md)).

## What CI checks

CI (continuous integration) is a set of checks GitHub runs on its own machines. Ours is `.github/workflows/ci.yml`. It runs on every pull request into `develop` or `main`.

| Check | On pull requests into | What it does |
|---|---|---|
| Commit messages | `develop`, `main` | Checks that every commit message follows the rules. |
| Checks | `develop`, `main` | Known holes in the libraries people get, format, type check, lint, unit tests and build. |
| From develop | `main` | Fails unless the pull request comes from `develop`. |

The browser tests don't run in CI. They run before each release ([testing.md](testing.md#e2e-tests)).

## Branch rules

Set on GitHub under **Settings › Rules › Rulesets**:

- `develop` and `main` change only through pull requests, merged with **Create a merge commit** (squash and rebase are off).
- A pull request into `develop` needs Commit messages and Checks to pass. Into `main`, it also needs From develop.
- Nobody can force-push to or delete `develop` or `main`.
- The repo admins can skip the pull request rule. Use it for the catch-up after a release, and for changes that can't break the app, like docs.

If you rename a check in `ci.yml`, rename it in the rulesets too, or pull requests wait for a check that never comes.

## How the app goes online

The deploy is `.github/workflows/deploy.yml`. On every push to `main` (every merged release), or when you start it by hand, it:

1. builds the app with `pnpm build`;
2. uploads `apps/studio/dist` to GitHub Pages;
3. GitHub serves it at <https://rbs.safwansayeed.in>.

There is no `gh-pages` branch. The built files go straight from the workflow to GitHub Pages.

The app uses relative paths, so the same build works on any host and in any folder. Only the picture a shared link shows needs the whole address, `VITE_RBS_SITE`. The deploy takes it from GitHub Pages. Building for another host, set it yourself: `VITE_RBS_SITE=https://app.example.org pnpm build`. Without it, a shared link shows words and no picture.

## The server the live app calls

Set the GitHub variable `VITE_RBS_SERVER` under **Settings › Secrets and variables › Actions › Variables**, like `https://api.example.org`. The deploy builds the app with it. People using the app can't change it.

Empty or missing, the app has no server, and hides Ask, Planet and Live room. After you change it, run the deploy again (**Actions › Deploy › Run workflow**). How to run the server: [run-a-public-server.md](run-a-public-server.md).

`.github/workflows/server-check.yml` asks that server five times a day, between 04:17 and 16:17 UTC, whether it is up. If it doesn't answer for five minutes, the run fails and GitHub emails whoever last changed the times in that file. To stop the emails while the server is off on purpose: **Actions › Server check › ⋯ › Disable workflow**. GitHub also switches it off by itself after 60 days without a commit; the same menu switches it on again.

## How it is set up

| Where | Setting |
|---|---|
| GitHub **Settings › Pages** | Source: **GitHub Actions**. Custom domain: `rbs.safwansayeed.in`. **Enforce HTTPS** on. |
| GitHub **Settings › Environments** | `github-pages` accepts deploys only from `main`. |
| GitHub **Settings › Advanced Security** | **Private vulnerability reporting** on, for the form in [SECURITY.md](../SECURITY.md). |
| The domain's DNS | A `CNAME` record: `rbs` → `sa-fw-an.github.io`, with no proxy. |

## Common jobs

| I want to… | Do this |
|---|---|
| ship a new version | Follow [release.md](release.md). Merging into `main` deploys it. |
| take back a bad release | On the merged pull request that broke it, press **Revert**. Merge that into `develop`, then make a new release. |
| the `deploy` job failed but `build` passed | **Actions › Deploy**, open the run, then **Re-run failed jobs**. Only the publishing runs again. GitHub keeps the built site for one day; after that, use **Run workflow**. |
| deploy again without changes | **Actions › Deploy › Run workflow**, with the branch set to `main`. |
| see why CI failed | Open the pull request, then **Details** next to the red check. Fix the code and push again; CI runs again by itself. |
| re-run a check that failed by chance | On the failed run, **Re-run failed jobs**. |
| change what CI runs | Edit `.github/workflows/ci.yml` in a pull request. |
