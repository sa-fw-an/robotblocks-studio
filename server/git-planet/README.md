# The planet feature

Planet shares projects as repos in one GitHub organisation. Each project is a public repo that holds:

| File               | What                                                                                                                                                   |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `projectData.json` | The project's save. Each change is a commit, so the repo is its history.                                                                               |
| `metaData.json`    | Its name, tags (`theme`) and dates. A fork also has `forkedFrom`, the address of the repo it came from. It says nothing of whose the project is. |
| `thumbnail.png`    | Its picture, when it has one.                                                                                                                          |

Anyone may look, open, like and report. Making, changing, publishing or hiding a project needs an **account**: see [Accounts](#accounts).

Until it is switched to the real GitHub, Planet uses a **local stand-in** for it, and nothing leaves this computer: see [Local or real GitHub](#local-or-real-github). On the real GitHub, the server acts as a **GitHub App**: it signs a short token with the App's private key (RS256, `lib/generate-jwt.ts`), trades it for an installation token (`services/get-token.ts`), which it keeps for most of the hour it lasts, and calls GitHub with octokit. When GitHub is down or a rate limit is reached, a call answers 503 `busy` (`lib/github-client.ts`). A list of every project, the likes and a search index are kept in SQLite (`node:sqlite`, with its FTS5 full-text search), so listing and searching never call GitHub. A new project stays hidden there (`visible = 0`) until its owner publishes it.

## Accounts

An account is a username and a password, and nothing else about the person: no email, no real name. They are kept only in SQLite, never in a repo, a zip or the log. A project belongs to the account that made it (`project_owners`), and the server writes the maker's name from there, never from what a call says.

- **Password**: 8 to 200 characters of any kind, but not one of the 2000 most common (`lib/easy-passwords.txt`), only digits, one letter again and again, or the username. Kept as a scrypt hash with its own salt and its settings (`lib/password-hash.ts`): 32 MB each, one at a time, 60 in line, then 503 `busy`.
- **Session**: signing in gives a token of 32 random bytes, sent as `Authorization: Bearer <token>`. Only its hash is kept. It ends 30 days after its last use, or a little before (`services/sessions.ts`), and an account has at most 20.
- **Recovery code**: 24 random letters, shown once when the account is made. It gives a new password without the old one, works once, and the answer has the next code. Without the password and the code, nobody can open the account again.
- **A new password**, by either way, ends every other session. Changing it, or deleting the account, asks for the password again.
- **Guessing** (`services/check-password.ts`): after each wrong password one caller waits longer for that name, up to 5 minutes. All callers together get 50 tries for one name in 10 minutes. The recovery code and open sessions work all the while, so nobody can lock an owner out. An unknown name and a wrong password get the same answer in about the same time.

A project from before accounts has no owner, only the hash of its **owner key**. Its key still opens it, until someone signed in claims it with that key. Then the key stops working.

## Local or real GitHub

Every GitHub call goes through one small interface, `GitHost` (`lib/git-host.ts`), with two kinds:

| Kind                | File                  | What                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| local (the default) | `lib/github-local.ts` | Keeps each repo as a bare git repository in `LOCAL_GITHUB_DIR/repos/<org>/<repo>` (default `data/git-planet/`, organisation `local` when `ORG_NAME` is empty), made with the `git` program. Pull requests and reports are JSON lists beside them. It answers in the same shapes as GitHub, with page addresses like `http://localhost:8787/local-github/local/my-song` (only names: the server has no page there). |
| real                | `lib/github-real.ts`  | Calls GitHub with octokit, as the GitHub App.                                                                                                                                                                                                                                                                                                                                                                      |

`lib/choose-git-host.ts` picks one on each call: **real only when `GITHUB_MODE=real` and every App setting is filled in and the key file is there**; anything else is local. The server writes which one is on to its log when it starts. The local repos stay where they are when you switch; they are never copied to GitHub.

To switch to the real GitHub, set it up as below and put `GITHUB_MODE=real` in `server/.env`. To go back, set `GITHUB_MODE=local` or remove the line.

## Set up the real GitHub

1. Make a GitHub organisation for the project repos and nothing else: Planet can read any repo in it, and deletes one that has the name of a deleted project. Keep `main` as its default branch name. Make a GitHub App in it with read and write access to the repos' contents, administration, issues and pull requests.
2. Install the App on the organisation, and download its private key (`.pem`) into `server/`. Git never keeps a `.pem` file there.
3. Fill in `server/.env`: `GIT_PLANET=on`, `GITHUB_MODE=real`, `GITHUB_APP_ID`, `GITHUB_INSTALLATION_ID`, `GITHUB_APP_PRIVATE_KEY_PATH`, `ORG_NAME`, and `MODERATION_REPO`, a repo you make in the organisation, best a private one, where each report becomes an issue. Every variable is in [.env.example](../.env.example).

`SQLITE_PATH` says where the database goes; empty, it is `data/projects.sqlite`. It is made the first time Planet is used. In local mode only `GIT_PLANET=on` is needed.

## Routes

Every route is at `/api/github`, like `GET /api/github/allRepos`. A body is JSON, up to 10 MB with a save in it and 300 KB without. A save is one text, never loose JSON. A route marked **account** answers 401 without a session. An **owner only** route (`middleware/verify-owner.ts`) needs the session of the project's owner: someone else gets 403, an unknown project 404. For a project nobody claimed yet, it takes `key`, the owner key, instead.

| Route                                        | What                                                                                                                                                                                                                                                |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /create`                               | Account. Body: `projectData` (needed), `repoName`, `projectName`, `description`, `theme` (tags, split by commas), `thumbnail` (a PNG data URL), `sendId` (the save's own id: sent again with the same one, it is made only once). Makes the repo and answers `{ success, repository }`. A taken name gets a random ending. |
| `POST /fork`                                 | Account. Body: `repositoryName`. Copies the newest save into a new repo of your own: `{ repoName, projectData, description }`.                                                                                                        |
| `POST /forkHistory`                          | Account. Body: `sourceRepo`. Like `/fork`, but the new repo keeps every commit.                                                                                                                                                               |
| `PUT /edit`                                  | Owner only. Body: `repoName`, `projectData`, `commitMessage`, `sendId` (as in `/create`). Commits the new save.                                                                                                                                                          |
| `POST /publish`                              | Owner only. Body: `repoName`, and any of `projectName`, `description`, `tags` (a list), `thumbnail` (a PNG data URL, or `null` to show none). Shows the project on Planet.                                                                                           |
| `PUT /details` | Owner only. Body: `repoName`, `projectName`, `description`, `tags` (a list). Changes the words others see. |
| `POST /delete` | Owner only. Body: `repoName`. Deletes the project for good, with every version. Copies others made stay, and no new project gets its name. |
| `PUT /toggleVisibility`                      | Owner only. Body: `repoName`, `visible` (true or false). Shows or hides the project. A hidden one can be read only by its owner.                                                                                                                                                           |
| `POST /create-pr`                            | Owner of the fork only. Body: `forkRepo`, `updatedProjectData`. Opens a pull request on the project the fork came from, in place of an older one from the same fork: `{ success, prUrl }`.                                                                                                |
| `GET /openPR?repo=`                          | Owner only. The repo's open pull requests, each with the save on its branch.                                                                                                                                                                                    |
| `POST /closePR`                              | Owner of the project it was offered to only. Body: `repoName`, `number`. Closes an open pull request without taking it, and deletes its branch.                                                                                              |
| `GET /commitHistory?repoName=`               | The repo's commits, as GitHub lists them.                                                                                                                                                                                                           |
| `GET /getProjectData?repoName=`              | The newest save, as `{ content }`.                                                                                                                                                                                                                  |
| `GET /getProjectDataAtCommit?repoName=&sha=` | The save as it was at one commit.                                                                                                                                                                                                                   |
| `GET /allRepos?page=&limit=&sort=&topic=`    | One page of the published projects: `{ data, meta: { page, limit, total, totalPages } }`. `sort` is `createdAt` (default), `likes`, `downloads` or `projectName`; `topic` keeps only those with that tag, and then `total` can be 5 seconds old. 24 a page, at most 50. `maker` of each is its owner's username, or null.                    |
| `GET /search?q=&page=&limit=`                | Like `allRepos`, for the projects whose name, description, maker and tags have every word of `q` (up to 100 letters), best match first. A Chinese, Japanese or Thai word is found inside a phrase too, then newest first.                                                                                                                     |
| `GET /mine` | Account. Every project of yours, hidden ones too, last changed first, each with `remixedFrom`, `remixedTitle`, that one's title while it is shared, or an empty text, and `offers`, how many open offers it has: `{ data }`. |
| `GET /maker/:username?page=&limit=` | Like `allRepos`, for the published projects of one maker, newest first. |
| `POST /claim` | Account. Body: `repoName`, `key`. Makes a project from before accounts yours. |
| `POST /account/signUp` | Body: `username`, `password`. Answers `{ username, token, recoveryCode }`. |
| `POST /account/signIn` | Body: `username`, `password`. Answers `{ username, token }`. |
| `POST /account/recover` | Body: `username`, `recoveryCode`, `newPassword`. Answers like `signUp`, with the next code. |
| `GET /account/me` | Account. `{ username }`. |
| `POST /account/signOut` | Account. Ends this session. |
| `POST /account/changePassword` | Account. Body: `password`, `newPassword`. Answers `{ username, token }`. |
| `POST /account/delete` | Account. Body: `password`. Deletes the account with all its projects and playlists. |
| `GET /tagManifest`                           | The 10 most used tags of the published projects, with how often each is used; the first 8 are shown as buttons. They are counted again every 5 seconds at most.                                                                                     |
| `POST /like`                                 | Body: `repoName`, `userId`, `like` (true or false). Each `userId` counts once: `{ repoName, liked, likes }`, where `liked` says whether anything changed.                                                                                           |
| `GET /thumbnail/:repoName`                   | The picture, with an `ETag` so a browser that has it gets a short 304.                                                                                                                                                                              |
| `GET /download/:repoName`                    | The repo as a zip file. Counts one more download.                                                                                                                                                                                                   |
| `POST /report`                               | Body: `repoName`, `description` (why). Opens an issue in `MODERATION_REPO`; locally, adds it to `issues/<org>/<repo>.json`.                                                                                                                         |

### Playlists

A **playlist** is a list of shared projects that one account made. Its routes are at `/api/github/playlists` (`routes/playlist-routes.ts`), and they are a server feature of their own, `planet-playlists`: on whenever Planet is, so an app can tell this server from an older one without them.

- `GET /playlists/one/:id`: one playlist for anyone who knows its id: `{ id, name, description, maker, updatedAt, projectCount, projects }`, the projects in order as `allRepos` lists them. Its owner also gets `notShownCount`. The id is 12 random bytes, so nobody can guess one.
- `GET /playlists/by/:username`: the playlists of one maker that have a project to show, `cover` the name of the first. `GET /playlists/mine?repoName=`, with an account: every one of yours, each with `hasProject`, 1 when that project is in it.
- `POST /playlists/make`, with an account. Body: `name`, `description`. `POST /playlists/report`. Body: `playlistId`, `description` (why).
- For its owner, each with `playlistId`: `POST /playlists/change` (`name`, `description`), `/add` and `/remove` (`repoName`), `/move` (`repoName`, and `before`, another project, or nothing for the end), `/removeNotShown` and `/delete`. Each answers the playlist as it is now, and names projects, never numbers in the list, so two tabs can't mix it up. Someone else's playlist answers like one that is not there: 404 `no-playlist`.
- A project that is hidden or taken off Planet keeps its place, but is not shown or named to anyone. It is back once it is shared again. A deleted one is gone.

## Limits

Everything that comes in has a limit:

- **Calls an hour** from one caller: 240 new projects, 1200 changes, 150 likes, 150 publishes, 60 reports, 150 changes of visibility, 120 new accounts, 300 sign-ins, 60 recovery codes, 60 changes of an account, 600 claims, 2400 reads of whole saves or zips, 3000 of a project's versions, 3000 of its offers, and 24,000 other reads. For playlists: 240 new ones, 3600 changes, 60 reports and 6000 reads. More answers 429. A caller is counted by address, an IPv6 address by its /56. A class of 40 shares one address, so these fit a class.
- **Calls an hour** from one account, from any address: 60 new projects, 300 changes, 10 publishes and 20 changes of visibility. More answers 429.
- **Bytes a day** sent or copied (`middleware/daily-share.ts`): 100 MB from one account and 400 MB from one caller, then 429.
- **Big reads** (`lib/send-read.ts`): 40 at once from one caller and 100 in all, then 429; and answers not read yet of 10 MB for one caller and 120 MB in all, then 503 `busy`.
- **Texts and tags** longer than anyone types answer 400 (`middleware/check-fields.ts`).
- **Pictures**: only a PNG, up to 1000 pixels a side and 150,000 characters as a data URL (`lib/picture-check.ts`). Any other is left out.
- **Disk**, in local mode (`lib/storage.ts`): 35 MB for one project, with at most 5 MB of offers in it (413 `project-full`), and `PLANET_STORAGE_MB` for all of them (507 `planet-full`). A new project that fails halfway is deleted again (`services/undo-new-repo.ts`), so it takes no space nobody can find. If GitHub can't delete it then, the log names the repo.
- **Offers** (`services/offer-limits.ts`): 1 MB each, 60 open and 5 MB together on one project. To one project, an account may send 10 a day and 2 MB, and a caller 150 a day and 10 MB. A new offer takes the place of an older one from the same remix. More answers 429 until the owner closes some.
- **Branches**, one for each open offer: 80 in one project, in local mode. **Reports**: 1000 kept. Then a new one takes the place of the oldest whose project is gone, or that the same caller sent again for the same project; with none of those it answers 507.
- **Playlists**: 50 for one account, 100 projects in each (409), a name of 100 letters and a description of 500. One person has no two with the same name. **Reports about playlists**: one from each caller, 20 about one playlist and 1000 in all.
- **Saves in work** (`middleware/save-gate.ts`): every route that reads, copies or writes a whole save counts its size until the work is done, 20 MB for one caller and 40 MB in all. None wait: more answer 503 `busy`, and a small save still finds a place between big ones.
- **Copies with every version** (`/forkHistory`): 2 made at once, then 503 `busy`.
- **git** (`lib/run-git.ts`): 8 at once, 20 seconds each, with none of the server's keys and none of the computer's git settings or hooks.

## Moderate

In local mode, with `REPORTS_PORT=8791` in `.env`, `http://localhost:8791` shows the reports as a page (`reports-page/`), where a project can be hidden, shown again or deleted. It is a server of its own, beside the public one: it has no password, listens only on this computer, and refuses calls from other websites. A project hidden there is in the table `hidden_projects`, and its owner gets 403 `hidden-by-moderator` when they share it. The page shows reported playlists the same way. A playlist hidden there is seen only by its maker. Its reports are in the table `playlist_reports`, apart from those about projects, on the real GitHub too.

The rest is done from the server's computer, in `server/`:

```sh
node --env-file-if-exists=.env moderate-planet.ts reports
node --env-file-if-exists=.env moderate-planet.ts projects
node --env-file-if-exists=.env moderate-planet.ts delete my-song
node --env-file-if-exists=.env moderate-planet.ts clear-reports
node --env-file-if-exists=.env moderate-planet.ts accounts
node --env-file-if-exists=.env moderate-planet.ts delete-account ana
node --env-file-if-exists=.env moderate-planet.ts playlist-reports
node --env-file-if-exists=.env moderate-planet.ts delete-playlist 3xAmPl3-1d_oFoNe
```

`reports` lists what people reported, `projects` the 100 newest projects, hidden ones too. `delete` removes a project with all its versions, for good; remixes others made of it stay, each under its own name. A **hidden** project opens only for its owner (`middleware/refuse-hidden.ts`): every other read, a copy too, answers 404 `not-shared`. A project its owner hid can be shown again by them; one hidden on the reports page can't. On the real GitHub each repo is public, so there a hidden project can still be found on GitHub itself.

`accounts` lists the 100 newest accounts, each with how many projects it has. `delete-account` deletes one for good, with all its projects, like its owner can. `playlist-reports` lists the reported and hidden playlists, each with its id, and `delete-playlist` deletes one. The projects in it stay.

On the real GitHub, `reports` and `clear-reports` don't work: there each report is an issue in `MODERATION_REPO`. The others do, and deleting takes the repo off GitHub too, but only one in Planet's lists. Delete a project here and not on GitHub, or it stays in the lists.

## Files

Each folder holds one kind of part: `routes/` lists the routes, `middleware/` has the sign-in check, the owner check and the limits, `controllers/` read each request and answer it, `services/` do the work through the `GitHost` and SQLite, `lib/` has the small parts they share, and `config/` reads the settings.

## Test

```sh
pnpm vitest run server/tests/git-planet
```

The tests never call GitHub. They run the routes against the local stand-in in a temporary folder, and again with a mocked octokit (`tests/git-planet/fake-github.ts`) as the real GitHub, with an in-memory database. Planet needs the `git` program on the server's computer in local mode, and for `/forkHistory` in both.
