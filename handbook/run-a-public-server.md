# Run a public server

How to run the optional server so that people on the internet can use it: on a computer at home, a rented Linux server, or anywhere Docker runs. To run it only for yourself, see [server/README.md](../server/README.md) instead.

Strangers will send it anything. So it runs in **containers**: closed boxes with their own files and network. `server/container/compose.yaml` makes three:

```text
your tunnel or reverse proxy → door → server → exit → the AI providers, and nowhere else
```

- **door**: the only one that can be called, and only from this computer. It hands every byte on.
- **server**: does the work. It is not an administrator, can write only in its data and a small folder in memory, and can reach neither the internet, your network nor this computer.
- **exit**: the server's only way out. It opens https to the hosts in `ALLOWED_HOSTS` and refuses the rest.

## What to turn on

Start with live rooms only, and add the others when that works.

| Feature | What strangers can do with it |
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

Fill in `public.env`: `ALLOWED_ORIGINS` is your app's address, like `https://app.example.org`. For the AI tools, put the hosts of the two addresses in `ALLOWED_HOSTS` in `compose.yaml` too. Then:

```sh
docker compose up -d --build
docker compose ps                        # the server says (healthy)
curl http://127.0.0.1:8790/health        # lists the features that are on
```

If it keeps restarting, `docker compose logs server` says why in one line. It refuses to start with settings that are not safe for strangers, like no `ALLOWED_ORIGINS`, or a feature without its limits.

For another port, start it with `PUBLIC_PORT=9000 docker compose up -d`.

## Put it on the internet

Point one tunnel or reverse proxy, with https, at `http://127.0.0.1:8790`. It must:

- add the caller's address to the end of `X-Forwarded-For`,
- pass an answer on as it comes, without collecting it first: the connection and live rooms are streams that stay open,
- keep a quiet connection open for at least 60 seconds, since the server writes every 25,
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

```sh
docker compose exec server node moderate-planet.ts reports
docker compose exec server node moderate-planet.ts projects
docker compose exec server node moderate-planet.ts delete my-song
docker compose exec server node moderate-planet.ts clear-reports
docker compose exec server node moderate-planet.ts accounts
docker compose exec server node moderate-planet.ts delete-account ana
```

`delete` is for good. `delete-account` is too, and takes all the projects of that account with it. Remixes of a project stay: find them with `projects`, and delete each. More in [git-planet/README.md](../server/git-planet/README.md#moderate).

## Back up, restore and wipe

All data is in one Docker volume, `rbs-public_data`. Close the door first, so nothing changes meanwhile:

```sh
docker compose stop door
docker compose exec -T server tar -cz -C /data . > planet-backup.tgz
docker compose up -d
```

Keep the backup private: it holds hidden projects too. To wipe everything, then put a backup back:

```sh
docker compose down --volumes
docker compose run --rm -T --no-deps server tar -xz -C /data < planet-backup.tgz
docker compose up -d
```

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
