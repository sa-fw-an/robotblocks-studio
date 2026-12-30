# Run a public server

How to run the optional server so that people on the internet can use it: on a computer at home, a rented Linux server, or anywhere Docker runs. To run it only for yourself, see [server/README.md](../server/README.md) instead.

It runs in **containers**: closed boxes with their own files and network. `server/container/compose.yaml` makes four:

```text
your tunnel or reverse proxy → door → server → exit → the AI providers, and nowhere else
this computer, only you → reports-door → server
```

- **door**: the only one that can be called, and only from this computer. It hands every byte on.
- **server**: does the work. It is not an administrator, can write only in its data and a small folder in memory, and can reach neither the internet, your network nor this computer.
- **exit**: the server's only way out. It opens https to the hosts in `ALLOWED_HOSTS` and refuses the rest.
- **reports-door**: leads to the page where you read Planet's reports. Only this computer can open it, and nothing public leads there.

## What to turn on

Start with live rooms only, and add the others when that works.

| Feature | What callers can do with it |
|---|---|
| Live rooms (`ROOMS=on`) | Use memory, up to the limits you set. Nothing is kept. |
| Planet (`GIT_PLANET=on`) | Put words and projects where everyone sees them, until you delete them. Fill the space you give it: then nobody can share until you make room. You must look at the reports. |
| AI tools (`AI_BASE_URL`, `AI_MODEL`) | Use up your key's limit for the day, so nobody else can ask until tomorrow. Get answers to other questions through the Helper, up to the limits. Use a key with a spending limit, or a free one. |

## Start it

You need Docker with Compose, version 28 or newer. The server's own settings file is `public.env`, apart from the `server/.env` you develop with.

```sh
cd server/container
cp public.env.example public.env
chmod 600 public.env          # only you can read it
```

Fill in `public.env`: `ALLOWED_ORIGINS` is your app's address, like `https://app.example.org`. For the AI tools, put the host of every AI address in it, like `AI_BASE_URL`, in `ALLOWED_HOSTS` in `compose.yaml` too. Then:

```sh
docker compose up -d --build
docker compose ps                        # the server says (healthy)
curl http://127.0.0.1:8790/health        # lists the features that are on
```

If it keeps restarting, `docker compose logs server` says why in one line. It refuses to start with settings that are not safe on the internet, like no `ALLOWED_ORIGINS`, or a feature without its limits.

For another port, start it with `PUBLIC_PORT=9000 docker compose up -d`.

## Put it on the internet

Point one tunnel or reverse proxy, with https, at `http://127.0.0.1:8790`, and never at 8791: that is the reports page, which asks for no password. It must:

- add the caller's address to the end of `X-Forwarded-For`,
- pass an answer on as it comes, without collecting it first: the connection and live rooms are streams that stay open,
- keep a quiet connection open for at least 60 seconds, since the server writes every 25,
- wait for an AI answer longer than `AI_SECONDS_PER_ASK`. A proxy in front may end a request sooner: Cloudflare ends one with no answer after 125 seconds, so `public.env.example` has 100,
- take bodies up to 11 MB,
- not write query strings to its log: a live room's secret key is in one.

Then build the app with `VITE_RBS_SERVER` set to the https address ([ci-and-deploy.md](ci-and-deploy.md#the-server-the-live-app-calls)).

`TRUST_PROXY` tells the server where a caller's address is. Every limit counts callers by it:

| In front of the server | `TRUST_PROXY` | If it is wrong |
|---|---|---|
| A tunnel, like Cloudflare's | `yes` | Empty: everyone counts as one caller, so one person can use up everyone's limit. |
| One reverse proxy, like nginx or Caddy | `yes` | The same. With nginx, set `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for`. |
| A tunnel or proxy in front of another proxy | Not supported | The last address is the inner proxy's, so everyone counts as one. Take one of them out. |
| Nothing | Empty | `yes`: anyone can write a false address, and no limit holds. |

## Before you go public

- [ ] The app's address in `ALLOWED_ORIGINS` starts with https, and is the only one there.
- [ ] `docker compose ps` shows the port as `127.0.0.1:8790`. On Linux, Docker opens a port **past** the computer's firewall, so never publish it on `0.0.0.0`.
- [ ] From another computer on your network, `http://<this computer>:8790/health` does not answer.
- [ ] From a phone on mobile data, `https://<your server>/health` answers.
- [ ] `public.env` is readable only by you, and `git status` does not show it.
- [ ] The disk has more free space than `PLANET_STORAGE_MB`.
- [ ] The computer never sleeps: turn sleep off, and let Docker and the tunnel start with it.
- [ ] The computer's system and Docker are up to date, and update themselves if they can.
- [ ] Docker's socket (`docker.sock`) is in no container. Whoever reaches it owns the computer.
- [ ] You know how to stop it, below.

## Stop it at once

```sh
docker compose stop door      # nobody can call any more; the rest runs on
docker compose down           # stop everything; Planet's data stays
```

Live rooms end when the server stops. The app keeps working without it.

## Look after Planet

Open <http://localhost:8791> on the computer that runs the server. The page lists every reported project and playlist with the reasons people gave.

| Button | What it does |
|---|---|
| Open | Opens the project in the app, so you can judge it. |
| Hide | Nobody but its maker can open it any more, and they can't share it again. |
| Show again | Takes Hide back. A project its maker had taken off Planet stays off. |
| Dismiss reports | Forgets the reports you read. The project stays as it is. |
| Delete for good… | Deletes the project with every version. It can't be undone. |

The buttons of a playlist do the same. Deleting a playlist leaves the projects in it on Planet.

Nothing tells you about a new report, so look now and then. For a server elsewhere, bring the page to your own computer over SSH, then open the same address: `ssh -N -L 8791:127.0.0.1:8791 you@your-server`. If 8791 is taken, start with `REPORTS_PORT=9001 docker compose up -d`.

The same and more from the terminal, in `server/container/`:

```sh
docker compose exec server node moderate-planet.ts reports
docker compose exec server node moderate-planet.ts projects
docker compose exec server node moderate-planet.ts delete my-song
docker compose exec server node moderate-planet.ts clear-reports
docker compose exec server node moderate-planet.ts accounts
docker compose exec server node moderate-planet.ts delete-account ana
docker compose exec server node moderate-planet.ts playlist-reports
```

`delete` is for good. `delete-account` is too, and takes all the projects and playlists of that account with it. Remixes of a project stay: find them with `projects`, and delete each. More in [git-planet/README.md](../server/git-planet/README.md#moderate).

## Back up, restore and wipe

All data is in one Docker volume, `rbs-public_data`. Back it up while the server runs:

```sh
./back-up.sh
```

It copies the list of projects, then each project, checks that the copy is whole, and puts it in `planet-backups` in your home folder. Only then does it delete the older backups, all but the newest two. If anything fails, it says why and leaves the older ones alone. It needs as much free space in the volume as Planet takes now.

To back up each night, let your computer's own timer run it. With cron, add this line in `crontab -e`, with your own path:
`0 3 * * * PATH=/usr/local/bin:/usr/bin:/bin /path/to/server/container/back-up.sh`

Don't pack the volume yourself while people save: a project could come out broken. Keep the backups private, as they hold hidden projects too, and keep one on another computer. To wipe everything, then put a backup back:

```sh
docker compose down --volumes
docker compose run --rm -T --no-deps server tar -xz -C /data < planet-backup.tgz
docker compose up -d
```

`planet-backup.tgz` stands for the backup you choose.

## Move to another server

Planet, live rooms and the AI tools all run from this one folder, so they move together. Two things are yours and not in git: `public.env`, and the volume with Planet's data. The app keeps calling the same https address, so it needs no new build.

1. On the new server, install Docker and get the same version of the code. Copy `public.env` into `server/container/`, over SSH, and `chmod 600` it.
2. On the old one, close the door first, so no project shared there is left behind: `docker compose stop door`. Make a backup as above. Then stop everything, and keep the volume: `docker compose down`.
3. Copy the backup to the new server. There, in `server/container/`:

   ```sh
   docker compose build
   docker compose run --rm -T --no-deps server tar -xz -C /data < planet-backup.tgz
   docker compose up -d
   docker compose exec server node moderate-planet.ts projects   # the same list as before
   ```

4. Point your tunnel or reverse proxy at the new server, under the same https address. Go through [Before you go public](#before-you-go-public) there.
5. Open a shared project and sign in. When both work, delete the backup and, on the old server, the data: `docker compose down --volumes`.

People stay signed in. Live rooms end, as with every stop. Never let both servers take calls: each would keep its own projects.

## Update

For a new version, get the code and build again. Do it once a month even when nothing changed: `--pull --no-cache` brings the newest security fixes of the system in the image.

```sh
git pull
docker compose build --pull --no-cache
docker compose up -d
```

For a newer Node, or the same one with newer fixes, change both `FROM` lines of `server/container/Dockerfile`. Its first lines say how.

## A key leaked

1. Delete the key at the AI provider, so it stops working at once.
2. Make a new one, and put it in `public.env`.
3. `docker compose up -d` starts the server again with it.

## A host that runs only one image

Some hosts run an image but no compose file. Build it from the repo's main folder:

```sh
docker build -f server/container/Dockerfile -t rbs-server .
```

Give it the same settings as environment variables, and a volume at `/data`. It still refuses unsafe settings. But the door, the exit and the limits on the container are in `compose.yaml`, so set the host's own: a read-only file system with a writable `/tmp`, memory limits, and no way out but to the AI providers.
