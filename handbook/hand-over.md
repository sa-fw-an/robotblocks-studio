# Hand over the project

What a new maintainer needs to run RobotBlocks Studio on their own.

## What the project runs on

| Part | Where | Who controls it |
|---|---|---|
| Code, issues, pull requests | GitHub: `sa-fw-an/robotblocks-studio` | The repo owner and its admins |
| Checks and deploy | GitHub Actions, in the same repo | Whoever can change `.github/workflows/` |
| The live app | GitHub Pages, from the same repo | The repo owner and its admins |
| The address `rbs.safwansayeed.in` | The DNS of `safwansayeed.in` | The domain's owner |

The live app needs no server, database, paid service or secret key. Ask, Planet and Live room use the optional server, which somebody has to run ([run-a-public-server.md](run-a-public-server.md)). The live app finds it through a GitHub variable ([ci-and-deploy.md](ci-and-deploy.md#the-server-the-live-app-calls)); without one, it hides the three. GitHub Actions and Pages are free for a public repo.

## Give someone control

1. **Add them to the repo.** GitHub **Settings › Collaborators › Add people**. They can then open pull requests and merge them once CI passes.
2. **Make them an admin** if they should change settings, rules and Pages too. A personal repo has no admin role to give, so first move it into a GitHub organisation, then make them an admin there.
3. **Or move the repo to them.** GitHub **Settings › General › Transfer ownership**. Issues, pull requests, stars and history move with it, and GitHub sends visitors from the old address to the new one.

The branch rules let the repo admins skip them. After a move, check that **Settings › Rules › Rulesets** still lets the new owner skip them.

## Keep the app online after a move

The workflows need no change. After moving the repo:

1. Open **Settings › Pages**. Check that **Source** is **GitHub Actions**.
2. Choose the address:
   - **Keep `rbs.safwansayeed.in`:** the domain's owner changes the `rbs` CNAME record to point at `<new-owner>.github.io`.
   - **Use a new domain:** add a `CNAME` record on it pointing at `<new-owner>.github.io`, with no proxy. Put the domain in **Settings › Pages › Custom domain**, then turn on **Enforce HTTPS**.
   - **No domain:** clear the custom domain. The app is then at `https://<new-owner>.github.io/robotblocks-studio/`.
3. Run **Actions › Deploy › Run workflow** on `main` once to put the app online.
4. Change the website link in the repo's **About** box to the new address.

The app uses relative paths, so it works at any address without a code change.

## If the maintainer leaves

Nothing stops working. The live app stays online, because GitHub Pages keeps serving the last deploy. CI keeps checking pull requests.

What needs a person:

- merging pull requests and making releases;
- renewing the domain, if the app uses one;
- updating dependencies when they get old: `pnpm outdated` lists them. Update a few at a time in a pull request, and run every check and the browser tests.

## Where to read next

| To learn | Read |
|---|---|
| how to set up and make a change | [CONTRIBUTING.md](../CONTRIBUTING.md) |
| the rules every change follows | [AGENTS.md](../AGENTS.md) |
| how CI, the branch rules and the deploy work | [ci-and-deploy.md](ci-and-deploy.md) |
| how to ship a new version | [release.md](release.md) |
