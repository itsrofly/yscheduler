#!/usr/bin/env bash

set -euo pipefail

cd "$(dirname "$0")/.."
bash ./scripts/ensure-env.sh
docker compose up --build --abort-on-container-exit --exit-code-from tests tests