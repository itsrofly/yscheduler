#!/usr/bin/env bash

set -euo pipefail

cd "$(dirname "$0")/.."
bash ./scripts/ensure-env.sh

docker compose up -d --build api

printf 'API is available at http://localhost:3000\n'
printf 'API token is stored in .env\n'
