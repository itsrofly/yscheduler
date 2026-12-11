#!/usr/bin/env bash

set -euo pipefail

docker compose -p integration -f docker-compose.test.yml logs tests api
docker compose -p integration -f docker-compose.test.yml down -v