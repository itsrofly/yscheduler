#!/usr/bin/env bash

set -euo pipefail

docker compose -p integration-tests --profile tests logs tests api

echo "Cleaning ⏳"
(docker compose -p integration-tests --profile tests down -v > /dev/null 2>&1 || true) && echo "Cleaning completed ✅"