# The server's image: Node, git, the files of server/ and the app's example projects. Build it with compose.yaml, next to this file.
# The long number is the exact image, so what is behind the name can't change unseen. To update Node, change the
# version in the two FROM lines (it must fit .node-version), and the number to the `Digest` this prints:
#   docker buildx imagetools inspect node:26.15.1-alpine3.25

# 1. Get the libraries. This part is thrown away afterwards, and pnpm with it.
FROM node:26.15.1-alpine3.25@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS libraries
WORKDIR /app
RUN npm install --global pnpm@10.33.2
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY server/package.json server/
RUN pnpm install --filter @rbs/server --prod --frozen-lockfile --ignore-scripts

# 2. The image that runs.
FROM node:26.15.1-alpine3.25@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33
# git keeps Planet's projects. npm is not needed to run, and what is not there can't be misused.
RUN apk upgrade --no-cache && apk add --no-cache git && rm -rf /usr/local/lib/node_modules /opt/yarn*
WORKDIR /app/server
COPY --from=libraries /app/node_modules /app/node_modules
COPY --from=libraries /app/server/node_modules ./node_modules
# Dockerfile.dockerignore says which files of server/ come in.
COPY server ./
# The example projects the AI reads, where they are in the repo too.
COPY apps/studio/examples /app/apps/studio/examples
# Stop the build if a secret, saved data or git's own folder came in after all.
RUN test -z "$(find /app/server -path '*/node_modules' -prune -o \( -name '.env*' -o -name '*.env' -o -name '*.pem' -o -name '*.sqlite*' -o -name data -path '/app/server/data' -o -name .git \) -print)"
# The only folder the server may write in. compose.yaml puts a volume there.
RUN mkdir /data && chown node:node /data
# Not root: a user that owns nothing but /data.
USER node
# PUBLIC=yes makes the server refuse to start with settings that are not safe for a public server.
ENV PUBLIC=yes HOST=0.0.0.0 PORT=8787 SQLITE_PATH=/data/projects.sqlite
CMD ["node", "main.ts"]
