#!/usr/bin/env bash

set -euo pipefail

bash ./scripts/envs.sh

docker compose -p integration -f docker-compose.test.yml up \
  -d --build --wait --wait-timeout 60 api