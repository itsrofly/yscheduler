# API development roadmap

Written for: the engineer who builds the backend API to match the dashboard.

The dashboard is the specification. Every item below comes from a service in `apps/dashboard/src/services/`. Request and response shapes are in [api-contract.md](api-contract.md). Switching the dashboard from mock to API transport only changes `VITE_USE_MOCK_TRANSPORT` and `VITE_API_BASE_URL`.

## Current state of the backend

What exists in `apps/api` today:

| Route | Auth | Notes |
|---|---|---|
| `GET /api/v1/health` | none | Used by the dashboard health indicator. |
| `GET /api/v1/.well-known/jwks.json` | none | Public signing keys. |
| `POST /api/v1/messages` | Bearer `API_TOKEN_KEY` | Schedules a message. Uses the engine's `create_message`. |
| `DELETE /api/v1/messages/{id}` | Bearer `API_TOKEN_KEY` | Cancels a message. |

Relevant engine facts (`packages/engine`):

- MongoDB stores documents in `messages` and `events`. Both have a TTL index on `expires_at`. Completed, canceled or finally failed messages get `expires_at = now + 30 days`.
- Redis with BullMQ runs the queue and workers. Concurrency and rate limits are per flow.
- Message headers and bodies are encrypted with AES-256-GCM (`ACTIVE_KEY`, plus `DECRYPTION_KEYS` for rotation).
- Delivery requests carry an ES256 JWT (`JWT_SIGNING_KEY`).

Gaps the dashboard needs filled: no read routes for messages, no stats, no flows listing, no session auth, no tokens, no dashboard-facing CORS or cookie policy.

## A. Service inventory

| Item | Service | Purpose | Endpoint | Method | Auth | Query / body | Data source | Priority |
|---|---|---|---|---|---|---|---|---|
| 1 | `useLogin` | Admin sign-in | `/auth/login` | POST | none | `{ password }` | Env `ADMIN_PASSWORD_HASH` (argon2id) | P0 |
| 2 | `useLogout` | End session | `/auth/logout` | POST | session | none | Session store | P0 |
| 3 | `useGetUser` | Session check on load | `/user` | GET | session | none | Session store | P0 |
| 4 | `useGetHealth` | Header status | `/health` | GET | none | none | Mongo and Redis ping | P0 (exists) |
| 6 | `useGetMessages` | Paged list | `/messages` | GET | session | query, sort, newest, from, to, flow, status, limit, cursor | `messages` (+ `events`) | P1 |
| 7 | `useGetMessageStats` | Metric cards | `/messages/stats` | GET | session | from, to | `messages` aggregation | P1 |
| 8 | `useGetMessage` | Single message detail | `/messages/{id}` | GET | session | none | `messages` | P1 |
| 8b | `useGetMessageEvents` | Event history, paged, newest or oldest first; refresh reloads | `/messages/{id}/events` | GET | session | limit, cursor, newest | `events` | P1 |
| 8c | `useGetSuggestions` | Query autocomplete values (bounded, no cursor) | `/messages/suggestions`, `/flows/suggestions` | GET | session | field, prefix, limit | aggregation on `messages`, `events` | P2 |
| 9 | `useRetryMessage` | Retry failed | `/messages/{id}/retry` | POST | session | none | `messages`, Redis queue | P2 |
| 10 | `useCancelMessage` | Cancel queued | `/messages/{id}` | DELETE | session | none | `messages`, Redis queue | P2 (session auth; the Bearer route exists) |
| 11 | `useCreateMessage` | Schedule from dashboard | `/messages` | POST | session | body | Engine `create_message` | P2 (exists, needs session auth) |
| 12 | `useUpdateMessage` | Partial update | `/messages/{id}` | PATCH | session | body | `messages` | P3 (no UI yet) |
| 13 | `useGetFlows` | Paged flow list and search | `/flows` | GET | session | query, limit, cursor | aggregation on `messages` | P2 |
| 13b | `useGetFlow` | One flow's counts | `/flows/{queueName}` | GET | session | none | aggregation on `messages` | P2 |
| 14 | Dashboard token: `useApiToken("dashboard")` | Status, create, reveal, regenerate | `/tokens/dashboard[...]` | GET/POST | session | none | `api_tokens` collection | P3 |

Priority: P0 needed for the app to start and sign in. P1 read paths that replace mock reads. P2 writes and operations. P3 tokens and cleanup.

## B. Contracts

Full request and response examples are in [api-contract.md](api-contract.md). Summary of the rules every route follows:

- **Pagination.** Every list is cursor-based: `/messages`, `/messages/{id}/events` and `/flows`. `limit` 1–100, default 25. Anything else returns `400`. The cursor is opaque. `nextCursor: null` ends the list. No list is unbounded.
- **Event history.** A message can have many events, so the detail view never receives them in the message. `/messages/{id}/events` returns them paged, newest first by default (`newest=false` for oldest first).
- **Totals.** Every cursor page carries `total`, the count of rows matching the filters. It is a `countDocuments` with the same filter, so it costs one extra count per page request. Cache it per filter for a few seconds if it becomes slow on large collections.
- **Lazy loading.** The dashboard loads the next page when the end of a list scrolls into view, not through a button. The services are unchanged; only the views decide when to call `loadMore`.
- **Suggestions.** Query autocomplete values come from `/messages/suggestions` and `/flows/suggestions`. They are bounded by `limit` (max 50) and filtered by a field allowlist, not a list.
- **Filtering and search.** Done on the server. The `query` parameter reuses the same expression language the dashboard already offers in its autocomplete. Field names in `query` must be validated against an allow list.
- **Stats.** `/messages/stats` is an aggregation over the same filters as the list, and returns counts only.
- **Errors.** `{ "error": string }` with the right status. `401` means no valid session. The dashboard treats any `401` on a signed-in route as session expiry.
- **Mutations.** `409` when the state does not allow the action (retrying a non-failed message, cancelling a completed one, creating a second token).

## C. Backend architecture

### Storage

- **`messages` collection.** Already exists. Keep the current document shape so the dashboard contract maps directly.
- **`events` collection.** Already exists. Each event references its message. The list endpoint needs the latest event per message. Store a denormalized `latestEvent` (type, occurredAt) on the message, updated on every event write. This turns the status filter and the latest-status sort into indexed reads instead of an aggregation per page.
- **`api_tokens` collection.** One document for the dashboard token, keyed by `kind` with a unique index. Fields: `kind`, `encryptedToken` (AES-256-GCM, same key scheme as message bodies), `tokenHash` (SHA-256, for validating Bearer requests without decrypting on every call), `createdAt`, `rotatedAt`.
- **`sessions`.** Either a Redis key per session (recommended: expiry and revocation are native) or a Mongo collection with a TTL index on `expiresAt`.

### Indexes

| Collection | Index | Serves |
|---|---|---|
| `messages` | `{ createdAt: -1, _id: -1 }` | default list order and cursor |
| `messages` | `{ "latestEvent.occurredAt": -1, _id: -1 }` | `sort=event` cursor |
| `messages` | `{ "latestEvent.type": 1, createdAt: -1 }` | `status` filter and stats |
| `messages` | `{ "flow.key": 1, createdAt: -1 }` and the queue name field | flow views |
| `messages` | `{ expiresAt: 1 }` TTL (already exists) | retention |
| `events` | `{ messageId: 1, occurredAt: -1, _id: -1 }` | history on the detail view, newest first, cursor |
| `api_tokens` | `{ kind: 1 }` unique | token lookup |

Run `explain` on every list query shape before release. Compound indexes must cover the sort so no in-memory sort is needed.

### Pagination

Cursor-based everywhere. The cursor encodes the last sort key and `_id`, base64url, and is validated on decode. Do not use `skip`. Stats use aggregations with `$match` on the same indexes.

### Stats

`/messages/stats` runs `$match` on `createdAt` and then `$group` on `latestEvent.type`. Counts are cheap because they use the `createdAt` index. If a period is very large, cache the result for 30 seconds in Redis, keyed by the query. Do not cache the list.

### Search and the query language

Parse `query` server-side into a Mongo filter. Support the operators the dashboard already shows: `and`, `or`, `!`, parentheses, and `field:value` terms. Use `$regex` only on indexed prefixes or on `url`, with a length limit. Reject unknown fields with `400`.

### Authentication

- **One password, three credentials.** The administrator password (`ADMIN_PASSWORD_HASH`, argon2id) is only used for login. The session token it produces is short-lived and is what generates, regenerates, and reveals the API token. The API token lasts until it is regenerated. The master key (`API_TOKEN_KEY`, optional) lasts as long as the environment value. Data routes accept the session, the API token, or the master key. The per-endpoint matrix is in [api-contract.md](api-contract.md#endpoint-access).
- **Session token.** Random id in an `HttpOnly`, `Secure`, `SameSite=Strict` cookie. Expires after 30 minutes of inactivity (the dashboard's mock uses the same TTL) and is revoked on logout.
- **Startup and middleware checks.** At startup the API refuses to run when neither `ADMIN_PASSWORD_HASH` nor `API_TOKEN_KEY` is set, and warns when one of them is missing. Each request is checked only against the credentials that route accepts (the contract's endpoint matrix), so a route never accepts a credential it should not.
- **Login rate limiting.** Per IP and globally. Return `429`.
- **CSRF.** `SameSite=Strict` plus a check that mutating requests send `Content-Type: application/json`.
- **Transport.** The dashboard uses `credentials: 'include'`. Set CORS to the dashboard origin only, with `Allow-Credentials`.

### Dashboard token and master key

**Dashboard token.** Generated by the backend when the user clicks Generate in the dashboard. The request carries the session token, and the backend returns the raw token in that response. Generation is never automatic on dashboard load. Managed through `/tokens/dashboard`.

**The security trade-off (must be decided before P3).** The dashboard wants a reveal and copy button for the token, so the raw value has to be recoverable. A hash cannot be reversed, so with hash-only storage the token can only be shown once, at creation. The options:

| Option | Reveal after creation | Security cost |
|---|---|---|
| A. Hash only, show once | no | Strongest. The UI must say "copy it now". This conflicts with the requirement that the token stays reachable from the home dashboard. |
| B. Encrypted at rest, reveal behind session (recommended) | yes | The key `ACTIVE_KEY` decrypts tokens. Anyone with DB and key access can read them. Authenticated reveal only, rate limited, and every reveal writes an audit event. |
| C. Plaintext | yes | Not acceptable. |

Recommendation: option B, using the existing encryption module. Keep `tokenHash` alongside so validation is a hash lookup and does not decrypt on every request. The reveal route must sit behind the admin session, never behind the master key.

**Regeneration.** Replace `encryptedToken` and `tokenHash` in a single atomic `findOneAndUpdate`. The old hash stops matching immediately; no grace period.

**Master key.** Optional. Configured in the backend environment (`API_TOKEN_KEY`, documented in `.env.example`, at least 32 bytes), the same way as `ADMIN_PASSWORD_HASH`. The API and dashboard never generate, reveal, or regenerate it. It lasts as long as the environment value. Rotation means changing the environment value and restarting.

Use case: direct backend access for scripts and integrations, without the dashboard. The master key is accepted on the data routes. Login and token generation reject it, because those need the administrator password.

Current code gap: `authorize` compares the Bearer value with `==`, which is not constant-time. Compare with a constant-time function, and refuse to start when the key is shorter than 32 bytes.

### Background processing and scheduler

- The Redis queue and BullMQ workers already process deliveries. The API only enqueues. Keep it that way: no delivery work in request handlers.
- The scheduler authenticates to the API with a service identity, not the admin session. If it calls the API, use the master key on the direct routes only, and never share the dashboard token.
- Retention: the TTL index removes old documents. Stats and lists must tolerate documents disappearing between pages (the cursor simply points past them).
- Long operations (bulk cancel, bulk retry) belong in background jobs. Return `202` with a job id, and add `/jobs/{id}` when needed. Not needed for P0–P3.

### Input validation

- Validate every request body with the existing `validator` rules in the engine, plus: `limit` range, cursor shape, `from`/`to` parse, `query` field allow list, `flow` must exist for flow filters.
- Max body size for `POST /messages` (for example 256 KB, to match the largest realistic delivery body).
- Reject unknown fields on PATCH.

### Errors and logging

- One error shape: `{ "error": string }`. Never leak internal errors; log them with a request id and return "An internal error occurred." (the current behavior).
- Log admin logins, token reveals, token regenerations, and cancels with the request id. Never log token values or bodies.
- Metrics: request count and latency per route, Mongo and Redis latency, and queue depth.

### Performance and caching

- List: no cache (data changes constantly and the dashboard refreshes after mutations).
- Stats: 30-second cache, keyed by period, only if measurements show it is needed.
- Flows: derived from `messages`; if slow, maintain a small `flows` collection updated on message writes.

## D. Implementation phases

### Phase 1: Core infrastructure

- Config for `ADMIN_PASSWORD_HASH`, `API_TOKEN_KEY`, session TTL, CORS origin, and cookie settings.
- Startup checks from the contract: refuse to start when neither `ADMIN_PASSWORD_HASH` nor `API_TOKEN_KEY` is set, when `API_TOKEN_KEY` is under 32 bytes, or when `ADMIN_PASSWORD_HASH` is not a valid argon2id hash. Warn when one of the two is missing, naming what is disabled.
- `/health` pings Mongo and Redis.
- Error shape and request-id logging.

Done when: the API starts with the new env, `/health` reflects dependency state, and errors are JSON.

Depends on: nothing.

### Phase 2: Administrator session

- `POST /auth/login` (administrator password only), `POST /auth/logout`, `GET /user`, session middleware.
- Login rate limiting (5 failures per 15 minutes per IP, `429` with `Retry-After`).
- `503` on login when `ADMIN_PASSWORD_HASH` is not configured.

Done when: the dashboard login screen signs in against the real API, `GET /user` returns `401` without a session, and a session expires after 30 minutes idle.

Depends on: Phase 1.

### Phase 3: Message reads

- `GET /messages` with filters, sort, cursor, limit.
- `GET /messages/{id}`.
- `GET /messages/stats`.
- `latestEvent` denormalization and the indexes in section C.
- `GET /flows` and `GET /flows/{queueName}`.
- `GET /messages/{id}/events`, newest first, cursor-paginated.

Done when: every list and stats call in the dashboard works against Mongo with `explain` showing index scans for each query shape, and a 100k-message fixture returns a page in under 100 ms.

Depends on: Phase 2 (session guard) and the existing `messages`/`events` collections.

### Phase 4: Message operations

- Session-auth `POST /messages` (replacing the Bearer-only route for the dashboard; keep the Bearer route for direct clients).
- `POST /messages/{id}/retry`, `DELETE /messages/{id}` with the `409` rules.
- `PATCH /messages/{id}` (optional; no UI yet).

Done when: retry and cancel update both Mongo and the Redis queue, and the dashboard refresh shows the new event within one request.

Depends on: Phase 3 and the engine's queue operations.

### Phase 5: Dashboard tokens

- `api_tokens` collection and indexes.
- `GET /tokens/dashboard` (session, API token, or master key), `POST /tokens/dashboard` and `POST /tokens/dashboard/regenerate` (session only), `POST /tokens/dashboard/reveal` (session only).
- Encryption of `encryptedToken` and hash storage (the trade-off in section C must be decided first).
- Audit events for reveal and regenerate.

Done when: generate and regenerate return `401` without a session and succeed with one, the raw token is returned once in the response and the dashboard shows it hidden, reveal returns the same value across sessions, regenerate invalidates the old hash immediately, and an API token or master key cannot generate, regenerate, or reveal tokens.

Depends on: Phase 2 and the encryption module.

### Phase 6: Master key and direct access

- Constant-time comparison of the Bearer value with `API_TOKEN_KEY`, and the startup check on its length.
- Route guard: the master key is accepted on data routes and rejected by login and token generation, as the middleware checks in the contract describe.
- Document the direct API (`api-contract.md`) for users who run without the dashboard.

Done when: a request with the master key succeeds on data routes such as `POST /messages` and `DELETE /messages/{id}`, is rejected by `POST /auth/login` and the token generation routes, and a wrong key is rejected in constant time. The API starts without `API_TOKEN_KEY` when `ADMIN_PASSWORD_HASH` is set.

Depends on: Phase 2 (session guard).

### Phase 7: Background processing and scheduler

- Scheduler service identity (master key, direct routes only).
- Bulk operations as jobs, only if the dashboard needs them.

Depends on: Phase 6.

### Phase 8: Testing, performance, and production readiness

- Contract tests for every route in api-contract.md, run against both the mock and the API transport (the same frontend test suite).
- Load test: 100k messages, cursor pagination through the full list, filters combined with sort.
- Security review: session fixation, CSRF on mutations, token reveal rate limit, log scrubbing, CORS.
- Docker image and `docker-compose` health checks.

Depends on: all previous phases.

## E. Technology recommendations

| Need | Choice | Reason |
|---|---|---|
| Message and event storage | MongoDB (existing) | Already used; the document shape fits events in an array or a collection. |
| Queue and workers | Redis + BullMQ (existing) | Already used; keep the API enqueue-only. |
| Session store | Redis | Native expiry and revocation. |
| Password hashing | argon2id | Standard for a single admin password. |
| Dashboard token storage | AES-256-GCM (existing engine module) for the reveal copy, SHA-256 hash for lookup | See the trade-off in section C. |
| Master key | Environment variable, constant-time comparison | Set by the operator like the admin password; no API surface. |
| Pagination | Keyset cursor | Stable under inserts and deletes; no skip cost. |
| Caching | Stats only, 30 s, if measured | Lists must stay live. |

Not recommended now: a separate search engine (Mongo indexes and the query language cover the dashboard's needs), a separate analytics store (stats are cheap aggregations on indexed fields), and a multi-user permission model (out of scope for the initial release).

## F. Open decisions

1. **Token reveal.** Option B (encrypted at rest, reveal behind session) is recommended. Needs sign-off because it changes what a database leak exposes.
2. **Retry and cancel status rules.** The mock allows any status; the contract says `409`. Pick one and align the mock.
3. **Decided: flows are paginated.** `/flows` uses the same cursor contract as `/messages`, so no list is unbounded. The flow search suggestions use a bounded sample of the first 100 flows.
4. **Master key scopes.** The master key is a single full-access Bearer key set in the environment. Decide whether the first release needs read-only scopes.
5. **Decided: token routes need the session.** The dashboard no longer generates the token on first load. The user clicks Generate, and the request is authorized by the short-lived session that the administrator password produced. The earlier automatic-generation requirement is withdrawn. The administrator password is used only for login.

## G. Mock transport and integration checklist

- [x] Every route in api-contract.md is implemented in `apps/dashboard/src/mocks/config.ts`.
- [x] Components import only from `services/`; no component imports the mock.
- [ ] Contract tests that run the same scenarios against mock and API transports (Phase 8).
- [ ] Mock failure injection (for 5xx and network error paths) — the transport already maps network errors to `503`.
