#!/usr/bin/env bash

set -euo pipefail

docker compose -p integration-tests --profile tests up \
  --build \
  --abort-on-container-exit \
  --exit-code-from tests \
  tests