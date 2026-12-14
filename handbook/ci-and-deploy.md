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

CI is `.github/workflows/ci.yml`. It runs on every pull request, never on a plain push.

| Job | Runs on pull requests into | What it does |
|---|---|---|
| `commits` | `develop`, `main` | Checks every commit message. |
| `checks` | `develop`, `main` | Format, type check, lint, unit tests, build. About 4 minutes. |
| `from-develop` | `main` | Fails unless the pull request comes from `develop`. |
| `app-changed` | `main` | Says if anything other than Markdown or issue forms changed. |
| `browser-part` | `main` | The browser tests in Chrome, split across 4 machines. Skipped when `app-changed` says no. |
| `browser` | `main` | One result for the 4 parts, so the branch rules can ask for it. |

The browser tests reuse the build from `checks`, and Chrome is kept between runs, so they start quickly.

## Branch rules

Set on GitHub under **Settings › Rules › Rulesets**:

- `develop` and `main` change only through pull requests, and only with plain merges.
- A pull request into `develop` needs `checks` to pass. Into `main`, it needs `checks`, `browser` and `from-develop`.
- Nobody can force-push to or delete `develop` or `main`.
- The repo owner can skip these rules in an emergency. Use this only for changes that can't break the app, like docs.

## How the app goes online

The deploy is `.github/workflows/deploy.yml`. On every push to `main` (every merged release), or when you start it by hand, it:

1. builds the app with `pnpm build`;
2. uploads `apps/studio/dist` to GitHub Pages;
3. GitHub serves it at <https://rbs.safwansayeed.in>.

There is no `gh-pages` branch. The built files go straight from the workflow to GitHub Pages.

The app uses relative paths, so the same build works on any host and in any folder.

## How it is set up

| Where | Setting |
|---|---|
| GitHub **Settings › Pages** | Source: **GitHub Actions**. Custom domain: `rbs.safwansayeed.in`. **Enforce HTTPS** on. |
| GitHub **Settings › Environments** | `github-pages` accepts deploys only from `main`. |
| The domain's DNS | A `CNAME` record: `rbs` → `sa-fw-an.github.io`, with no proxy. |

## Common jobs

| I want to… | Do this |
|---|---|
| ship a new version | Follow [release.md](release.md). Merging into `main` deploys it. |
| deploy again without changes | **Actions › Deploy › Run workflow**, with the branch set to `main`. |
| see why CI failed | Open the pull request, then **Details** next to the red check. |
| change what CI runs | Edit `.github/workflows/ci.yml` in a pull request. If you rename a job, rename it in the branch rules too. |
