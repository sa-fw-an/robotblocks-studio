#!/bin/sh
# Backs up Planet while the server runs. How to use it: handbook/run-a-public-server.md
# It keeps the two newest backups, and touches them only once the new one is whole.
set -eu
cd "$(dirname "$0")"

folder="$HOME/planet-backups"
backup="$folder/planet-$(date -u +%Y%m%dT%H%M%SZ).tgz"

# Only you can read what is made here: it holds hidden projects and accounts.
umask 077
mkdir -p "$folder"
trap 'rm -f "$backup.part"' EXIT

docker compose exec -T server node container/copy-planet.ts > "$backup.part"
tar -tzf "$backup.part" > /dev/null
mv "$backup.part" "$backup"
echo "$backup"

ls "$folder"/planet-*.tgz | sort -r | tail -n +3 | while read -r older; do rm "$older"; done
