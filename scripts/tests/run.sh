#!/usr/bin/env bash

set -euo pipefail

docker compose -p integration -f docker-compose.test.yml up \
  --abort-on-container-exit \
  --exit-code-from tests \
  tests