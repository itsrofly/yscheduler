#!/usr/bin/env bash

set -euo pipefail

bash ./scripts/envs.sh

docker compose -p integration-tests --profile tests up \
  -d --build --wait --wait-timeout 60 api