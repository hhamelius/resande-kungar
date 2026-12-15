#!/usr/bin/env bash
# Switches the stack to the given images and restarts it. Run on the server by the deploy job
# (.github/workflows/deploy.yml), and locally by deploy-stack.yml with "latest".
#   deploy/deploy.sh <full commit sha from main | latest>
# The tag is written to deploy/.env, so that a later "docker compose up" keeps this version.
set -euo pipefail

image_tag="${1:-}"
if [[ ! "$image_tag" =~ ^([0-9a-f]{40}|latest)$ ]]; then
  echo "Usage: $0 <full commit sha | latest>" >&2
  exit 2
fi

cd "$(dirname "$0")"
if [[ ! -f .env ]]; then
  echo "deploy/.env is missing; create it from .env.example" >&2
  exit 1
fi

# Pull first, so that a tag without images fails here and .env keeps the running version
IMAGE_TAG="$image_tag" docker compose pull --quiet
if grep -q '^IMAGE_TAG=' .env; then
  sed -i "s/^IMAGE_TAG=.*/IMAGE_TAG=$image_tag/" .env
else
  echo "IMAGE_TAG=$image_tag" >> .env
fi

docker compose up -d --remove-orphans
# Exits with etl's exit code. If loading fails, the new version runs with the previous data.
docker compose wait etl
# Removes images that no container uses and that are older than a week; an older version can
# be pulled again by its sha
docker image prune --all --force --filter "until=168h"
echo "Running $image_tag"
