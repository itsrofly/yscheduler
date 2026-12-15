#!/usr/bin/env bash

set -euo pipefail

docker compose -p databases --profile db down

sed -i "s|^REDIS_URL=.*|REDIS_URL=redis://redis:6379|" .env
sed -i "s|^MONGODB_URI=.*|MONGODB_URI=mongodb://mongodb:27017/scheduler|" .env