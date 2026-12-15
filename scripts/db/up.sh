#!/usr/bin/env bash

set -euo pipefail

bash ./scripts/envs.sh

docker compose -p databases --profile db up -d

# Update .env database URLs to use the host ports exposed by docker-compose.
# REDIS_URL will point to redis://127.0.0.1:6379
# MONGODB_URI will point to mongodb://127.0.0.1:27017/scheduler
sed -i "s|^REDIS_URL=.*|REDIS_URL=redis://127.0.0.1:6379|" .env
sed -i "s|^MONGODB_URI=.*|MONGODB_URI=mongodb://127.0.0.1:27017/scheduler|" .env