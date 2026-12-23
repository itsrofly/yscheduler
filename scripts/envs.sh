#!/usr/bin/env bash

set -euo pipefail

if [[ -f .env ]]; then
    for key in API_TOKEN_KEY JWT_SIGNING_KEY ACTIVE_KEY; do
        if ! grep -Eq "^${key}=.+" .env; then
            printf 'Missing %s in .env. Add it or move .env aside to generate new keys.\n' "$key" >&2
            exit 1
        fi
    done
    exit 0
fi

command -v openssl >/dev/null || {
    printf 'openssl is required to generate API_TOKEN_KEY.\n' >&2
    exit 1
}

printf 'Generating encryption keys, This might take a little while...\n'
api_token_key="$(openssl rand -hex 32)"
jwt_signing_key="$(cargo run --quiet -p crypto --bin gen_signing_key | sed 's/^Jwt Key: //')"
active_key="$(cargo run --quiet -p crypto --bin gen_encryption_key | sed 's/^Encryption Key: //')"

umask 077
cat > .env <<EOF
API_TOKEN_KEY=${api_token_key}
JWT_SIGNING_KEY=${jwt_signing_key}
ACTIVE_KEY=${active_key}
DECRYPTION_KEYS=
REDIS_URL=redis://redis:6379
MONGODB_URI=mongodb://mongodb:27017/scheduler
EOF

printf 'Created .env with generated API, signing, and encryption keys.\n'
