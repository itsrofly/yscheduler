# Dashboard service contract

Written for: backend developers who will implement the API the dashboard already calls.

This document is derived from the frontend services in `apps/dashboard/src/services/`. The mock transport in `apps/dashboard/src/mocks/config.ts` implements every route here, so the mock and this document must change together. Switching `VITE_USE_MOCK_TRANSPORT=false` sends the same requests over HTTP to `VITE_API_BASE_URL` (default `/api/v1`) without changes to components or services.

## Conventions

| Topic | Contract |
|---|---|
| Base path | `/api/v1` |
| Format | JSON request and response bodies. `204` has no body. |
| Authentication | Three credentials, described in [Credentials and access](#credentials-and-access). Session cookie for the dashboard, Bearer for the direct API. |
| Errors | `{ "error": "<message>" }` with a 4xx/5xx status. The engine's current plain-text errors are accepted by the frontend, but JSON is the target. |
| Unauthorized | `401` with `{ "error": "..." }` when the credential is missing, invalid, or not accepted by the route. The frontend treats a `401` on a signed-in route as an expired session and returns to login. `auth/*` and `user` are exempt. |
| Pagination | Cursor-based. Opaque `cursor` string, `limit` capped at `100`, default `25`. Never offset-based. |
| Sorting | Server-side. Ties are broken by `_id` so cursors are stable. |
| Dates | ISO 8601 in responses. `from`/`to` accept `datetime-local` or ISO. |

## Credentials and access

There is one password and three credentials. The password is only used to sign in. Everything else is a credential the API issues or reads from the environment.

| Credential | Issued by | Lifetime | Used for |
|---|---|---|---|
| Administrator password | Backend env `ADMIN_PASSWORD_HASH` (argon2id hash) | Until changed in the environment | `POST /auth/login` only |
| Session token (cookie) | `POST /auth/login` | Short-lived: 30 minutes idle, revoked on logout | Dashboard routes, and generating, regenerating, and revealing the API token |
| API token | Backend, on `POST /tokens/dashboard` (or `/regenerate`), with a session | Until regenerated | Data routes as `Authorization: Bearer <token>` |
| Master key | Backend env `API_TOKEN_KEY` (optional, at least 32 bytes) | As long as the env value does not change | Data routes as `Authorization: Bearer <key>` |

The frontend never generates a token. It asks the backend with the session, and displays the token the backend returns. The session is enough for this because it is only issued after the administrator password was accepted, and it expires after 30 minutes.

The full list of which credential each endpoint accepts is in [Endpoint access](#endpoint-access).

### Rate limits

`POST /auth/login` is rate limited per client IP. The reference value is 5 failures in 15 minutes. Further attempts return `429` with a `Retry-After` header until the window passes. The backend chooses the final values.

### Startup checks (backend)

The API checks its environment when it starts, and refuses to start with a message naming the variables when the configuration cannot work:

| Condition | Result |
|---|---|
| Neither `ADMIN_PASSWORD_HASH` nor `API_TOKEN_KEY` is set | Refuse to start. Name both variables. There would be no way to sign in or call the API. |
| `ADMIN_PASSWORD_HASH` missing, `API_TOKEN_KEY` set | Start, with a warning. Login is disabled, so the session and the API token cannot be issued. The master key still works on data routes. |
| `API_TOKEN_KEY` missing, `ADMIN_PASSWORD_HASH` set | Start. The master key is not configured, which is fine. |
| `API_TOKEN_KEY` set but shorter than 32 bytes | Refuse to start. |
| `ADMIN_PASSWORD_HASH` set but not a valid argon2id hash | Refuse to start. |

### Middleware checks (backend, per request)

1. **Public** (`/health`, `/.well-known/jwks.json`): no credential check.
2. **Login** (`POST /auth/login`): only the administrator password is checked. Wrong password: `401`. Not configured: `503 { "error": "Administrator login is disabled: ADMIN_PASSWORD_HASH is not set" }`.
3. **Session-only routes** (`POST /auth/logout`, `GET /user`, `POST /tokens/dashboard`, `POST /tokens/dashboard/regenerate`, `POST /tokens/dashboard/reveal`): a valid session cookie is required. An API token or master key here is rejected with `401`.
4. **Data routes and token status** (`GET /tokens/dashboard`, `/messages...`, `/flows...`): resolve the credential in this order. Valid session cookie, then Bearer value compared in constant time with the master key, then Bearer value looked up as a hash of an API token. None matches: `401`. The master key is never stored in the database.

## Endpoint access

Which credential each endpoint accepts. ✓ means accepted, — means rejected with `401`.

| Endpoint | Public | Administrator password | Session | API token | Master key |
|---|---|---|---|---|---|
| `GET /health` | ✓ | — | — | — | — |
| `GET /.well-known/jwks.json` | ✓ | — | — | — | — |
| `POST /auth/login` | — | ✓ | — | — | — |
| `POST /auth/logout` | — | — | ✓ | — | — |
| `GET /user` | — | — | ✓ | — | — |
| `GET /messages` | — | — | ✓ | ✓ | ✓ |
| `GET /messages/stats` | — | — | ✓ | ✓ | ✓ |
| `GET /messages/{id}` | — | — | ✓ | ✓ | ✓ |
| `POST /messages` | — | — | ✓ | ✓ | ✓ |
| `PATCH /messages/{id}` | — | — | ✓ | ✓ | ✓ |
| `POST /messages/{id}/retry` | — | — | ✓ | ✓ | ✓ |
| `DELETE /messages/{id}` | — | — | ✓ | ✓ | ✓ |
| `GET /messages/{id}/events` | — | — | ✓ | ✓ | ✓ |
| `GET /messages/suggestions` | — | — | ✓ | ✓ | ✓ |
| `GET /flows` | — | — | ✓ | ✓ | ✓ |
| `GET /flows/{queueName}` | — | — | ✓ | ✓ | ✓ |
| `GET /flows/suggestions` | — | — | ✓ | ✓ | ✓ |
| `GET /tokens/dashboard` | — | — | ✓ | ✓ | ✓ |
| `POST /tokens/dashboard` (generate) | — | — | ✓ | — | — |
| `POST /tokens/dashboard/regenerate` | — | — | ✓ | — | — |
| `POST /tokens/dashboard/reveal` | — | — | ✓ | — | — |

Summary:

- **Administrator password only:** `POST /auth/login`.
- **Session only:** logout, `GET /user`, and every API token route that issues or reveals a token. An API token or master key cannot create, regenerate, or reveal the API token.
- **Session, API token, or master key:** messages (including event history and suggestions), flows (including suggestions), and token status.
- **Public:** health and JWKS.

## Service inventory

| Service (frontend file) | Purpose | Method | Endpoint | Auth | Mock |
|---|---|---|---|---|---|
| `useLogin` | Administrator sign-in | POST | `/auth/login` | none | yes |
| `useLogout` | End the session | POST | `/auth/logout` | session | yes |
| `useGetUser` | Current session / session check | GET | `/user` | session | yes |
| `useGetHealth` | API status indicator | GET | `/health` | none | yes |
| `useGetMessages` | Paged message list (filters, sort, search) | GET | `/messages` | session | yes |
| `useGetMessageStats` | Status counts for a date range | GET | `/messages/stats` | session | yes |
| `useGetMessage` | Single message (no event history) | GET | `/messages/{id}` | session | yes |
| `useGetMessageEvents` | Event history of one message, paged, either direction; refresh reloads from the first page | GET | `/messages/{id}/events` | session | yes |
| `useGetSuggestions` | Distinct values for a query field (bounded, no cursor) | GET | `/messages/suggestions`, `/flows/suggestions` | session | yes |
| `useCreateMessage` | Schedule a message | POST | `/messages` | session | yes |
| `useUpdateMessage` | Partial update of a message | PATCH | `/messages/{id}` | session | yes (not used by UI yet) |
| `useRetryMessage` | Re-queue a failed message | POST | `/messages/{id}/retry` | session | yes |
| `useCancelMessage` | Cancel a queued message | DELETE | `/messages/{id}` | session | yes |
| `useGetFlows` | Paged flow list and flow search | GET | `/flows` | session | yes |
| `useGetFlow` | Summary of one flow (counts, control settings) | GET | `/flows/{queueName}` | session | yes |
| `useApiToken()` | API token: status, generate, regenerate, reveal | GET/POST | `/tokens/dashboard[...]` | status: session, API token, or master key; generate, regenerate, reveal: session | yes |

## Authentication

### POST `/auth/login`

Request:

```json
{ "password": "the administrator password" }
```

Success `200`: the session cookie is set, body is the user.

```json
{ "id": "usr_demo", "email": "demo@yscheduler.local", "name": "Demo User" }
```

Errors: `401 { "error": "Invalid password" }`, `429 { "error": "Too many attempts. Try again later." }` with `Retry-After`, `503` when `ADMIN_PASSWORD_HASH` is not configured.

Mock only: the password is `demo-password`. It is a mock constant, not a credential.

### POST `/auth/logout`

Success `204`. Also `401` when the session is already gone; the frontend then signs out locally.

### GET `/user`

`200` with the user, or `401 { "error": "Your session has expired. Log in again." }`.

## Messages

### GET `/messages`

Query parameters:

| Param | Type | Default | Notes |
|---|---|---|---|
| `query` | string | none | Query-language expression, for example `events.latest_type:failed and method:POST`. Parsed server-side. |
| `sort` | `created` or `event` | `created` | |
| `newest` | boolean | `true` | Direction. |
| `from`, `to` | datetime | none | Bounds on `createdAt`. |
| `flow` | string | none | Queue name of a flow. |
| `status` | enum | none | `queued`, `processing`, `completed`, `failed`, `cancelled`. |
| `limit` | integer | `25` | `1`–`100`. Anything else: `400`. |
| `cursor` | string | none | Opaque value from the previous `nextCursor`. |

Request example:

```
GET /messages?query=method%3APOST&sort=created&newest=true&limit=25
```

Response `200`:

```json
{
  "items": [
    {
      "id": "65f1a0017f3a91c2a0000001",
      "url": "https://api.acme.io/hooks/orders",
      "method": "POST",
      "headers": { "ciphertext": [1, 2], "nonce": [3, 4], "version": "v1" },
      "body": { "ciphertext": [5, 6], "nonce": [7, 8], "version": "v1" },
      "flow": { "key": "orders", "rate": 10, "period": 1000 },
      "retry": { "attempts": 5, "delay": 5000, "strategy": "exponential" },
      "delay": 0,
      "createdAt": "2026-12-17T10:00:00.000Z",
      "expiresAt": "2027-01-16T10:00:00.000Z",
      "status": "queued",
      "attemptsMade": 0,
      "queueName": "bd41…",
      "latestEvent": { "id": "evt_1", "type": "queued", "occurredAt": "2026-12-17T10:00:00.000Z" }
    }
  ],
  "nextCursor": "NjVmMWEwMDE3ZjNhOTFjMmEwMDAwMDAx",
  "total": 1284
}
```

`nextCursor` is `null` on the last page. `total` is the number of rows matching the filters across all pages, not the number on this page; the dashboard shows it in list headers and footers. Clients never construct or parse a cursor. Field names in `items` are the same as `ScheduledMessage` in `apps/dashboard/src/types/message.ts`. A message never includes its full event history: `latestEvent` is the newest event, and the history is read through `GET /messages/{id}/events`. `queueName` is the queue the message belongs to.

Errors: `400 { "error": "limit must be an integer between 1 and 100" }`, `400 { "error": "Invalid cursor" }`, `401`.

Backend notes: the cursor is the last item's `_id` (or the sort key plus `_id` for `sort=event`). Requires an index on `createdAt`, `latestEvent.occurredAt` and `_id` (see the roadmap).

### GET `/messages/stats`

Query: `from`, `to` (same as `/messages`). The stats apply the same date bounds as the list.

Response `200`:

```json
{
  "total": 1284,
  "counts": { "queued": 40, "processing": 2, "completed": 1190, "failed": 52, "cancelled": 0 }
}
```

This is an aggregation, not a list. The dashboard uses it for the metric cards and never sums messages on the client.

### GET `/messages/{id}`

`200` with a `ScheduledMessage` (includes `queueName` and `latestEvent`, not the history), or `404 { "error": "Message not found" }`. The id is a 24-character hex string; anything else is `400 { "error": "Invalid message ID" }`.

### GET `/messages/{id}/events`

The event history of one message, newest first by default (`occurredAt`, ties broken by `id`, in the same direction). A message can have many events, so the history is cursor-paginated with the same rules as `/messages`.

| Param | Type | Default | Notes |
|---|---|---|---|
| `limit` | integer | `25` | `1`–`100`. Anything else: `400`. |
| `cursor` | string | none | Opaque value from the previous `nextCursor`. |
| `newest` | boolean | `true` | `true`: newest first. `false`: oldest first. |

Response `200`:

```json
{
  "items": [
    { "id": "evt_9", "type": "processing", "occurredAt": "2026-12-17T10:05:00.000Z", "data": { "attempt": 2 } },
    { "id": "evt_8", "type": "queued", "occurredAt": "2026-12-17T10:00:00.000Z", "data": { "queue_name": "bd41…" } }
  ],
  "nextCursor": null,
  "total": 2
}
```

`404 { "error": "Message not found" }` when the message is missing. Errors otherwise as `/messages`. The dashboard's refresh button reloads from the first page in the current direction. Event history is append-only, so the first page only gains rows at its newest end. The dashboard loads further pages lazily, when the end of the list scrolls into view.

### POST `/messages`

Request (`CreateMessageRequest`):

```json
{
  "url": "https://api.acme.io/hooks/orders",
  "method": "POST",
  "headers": { "X-API-Key": ["abc"] },
  "body": "{\"id\":1}",
  "flow": { "key": "orders", "rate": 10, "period": 1000, "concurrency": 1 },
  "retry": { "attempts": 5, "delay": 5000, "strategy": "exponential" },
  "delay": 0
}
```

Success `201`: `{ "id": "65f1a0017f3a91c2a0000009" }`.

Validation errors `400 { "error": "URL is required" }`. The backend's `validator` rules (URL, method, retry bounds) apply in the same form.

### PATCH `/messages/{id}`

Partial `ScheduledMessage` body. Only fields the backend allows to change. `200` with the updated message. Not yet used by the UI.

### POST `/messages/{id}/retry`

`200` with the message, status `queued`, `attemptsMade` `0`. `404` when missing. Retrying a message that is not `failed` should return `409 { "error": "Only failed messages can be retried" }` (the mock currently allows any status).

### DELETE `/messages/{id}`

`204` on success. `404` when missing. Cancelling a message that already completed should return `409 { "error": "Message has already completed" }`.

## Flows

### GET `/messages/suggestions`

Distinct values of one field, for query autocomplete. It is a bounded lookup, not a list, so there is no cursor.

| Param | Type | Default | Notes |
|---|---|---|---|
| `field` | string | required | One of the fields listed below. Anything else: `400`. |
| `prefix` | string | `""` | Returns values that contain it, case-insensitive. |
| `limit` | integer | `20` | `1`–`50`. Anything else: `400`. |

Fields: `_id`, `url`, `method`, `body.version`, `headers.version`, `flow.key`, `flow.rate`, `flow.period`, `retry.attempts`, `retry.delay`, `delay`, `events.latest_type`, `events.data.queue_name`, `events.data.attempt`, `events.data.remaining_attempts`, `events.data.reason`, `events.data.status`, `events.data.response`.

Response `200`:

```json
{ "values": ["502 Bad Gateway", "504 Gateway Timeout"] }
```

The values are computed over every message, not over a loaded page. Backend: an aggregation with `$match` on the prefix, `$group` on the value and `$limit`. The `events.data.*` fields need an unwind over `events`, so index `events` on `messageId` and cache results briefly if the lookup is slow.

### GET `/flows`

Query: `query` (flow search expression, for example `key:orders`), `limit` (`1`–`100`, default `25`), `cursor` (opaque, from the previous `nextCursor`). Flows are ordered by key, then by queue name, so the cursor is stable. Returns a cursor page of `FlowSummary`:

```json
{
  "items": [
    { "queueName": "bd41…", "flow": { "key": "orders", "rate": 10, "period": 1000 }, "messages": 412, "queued": 3, "completed": 390, "failed": 19 }
  ],
  "nextCursor": null,
  "total": 1
}
```

Errors: `400` for an invalid `limit` or `cursor`, `401` without a session.

### GET `/flows/suggestions`

Same contract as `/messages/suggestions`. Fields: `key`, `rate`, `period`.

### GET `/flows/{queueName}`

The summary of one flow, independent of any list page, so the detail view shows correct counts even when the flow is not on the loaded page. `200` with a `FlowSummary`, or `404 { "error": "Flow not found" }`.

## API token

There is at most one API token. Generating creates it; regenerating replaces it, and the previous value stops working immediately. Generating, regenerating, and revealing need the session. Reading the status also accepts the API token and the master key.

The routes use `{kind}`, which is always `dashboard`. Other values return `404`.

### GET `/tokens/{kind}`

Accepts a session, the API token, or the master key.

```json
{ "kind": "dashboard", "exists": true, "masked": "ys_dash_••••••••3f9c", "createdAt": "2026-12-17T09:12:00.000Z" }
```

`exists: false` returns `200` with only `kind` and `exists`. The raw token is never returned by this route.

### POST `/tokens/{kind}`

Session only. No request body. Creates the token. `201`, with the raw token returned in this response:

```json
{ "kind": "dashboard", "exists": true, "masked": "ys_dash_••••••••3f9c", "createdAt": "2026-12-17T09:12:00.000Z", "token": "ys_dash_…" }
```

Errors: `401` without a session, `409 { "error": "A token already exists. Regenerate it instead." }`.

The dashboard never calls this on its own. The user clicks Generate in the API token card.

### POST `/tokens/{kind}/regenerate`

Session only. No request body. Replaces the token. `200` with the same body as `POST /tokens/{kind}`. Errors: `401` without a session, `404 { "error": "No token exists yet" }`. The dashboard asks for confirmation before calling this.

### POST `/tokens/{kind}/reveal`

Session only. Returns the raw token for display or copying: `200 { "token": "ys_dash_…" }`. `404 { "error": "No token exists yet" }`, `401` without a session.

This route only works if the backend can recover the value. See the security note in the roadmap: storing only a hash makes reveal impossible. The contract assumes encrypted-at-rest storage (the same AES-256-GCM scheme the engine uses for message bodies). This is an open decision.

## Master key (optional, backend only)

The master key is optional. It is set in the backend environment (`API_TOKEN_KEY`, at least 32 bytes) and is never generated, shown, revealed, or regenerated by the API or the dashboard. It lasts as long as that environment value. Use it for direct access without the dashboard:

```
Authorization: Bearer <API_TOKEN_KEY>
```

It is accepted on the data routes. Login and token generation do not accept it. To rotate it, change the environment value and restart the API.

## Error handling in the frontend

| Status | Behavior |
|---|---|
| `400` | Shown as the message from the body. |
| `401` on a signed-in route | Session is treated as expired. The app returns to the login screen with a notice. |
| `429` | Too many failed login attempts. Shown with the wait from `Retry-After`. |
| `404` | Shown as the message from the body. |
| `409` | Shown. For token creation, the status is refreshed so the UI reflects the real state. |
| `5xx`, network failure | `503 { "error": "Unable to reach the API" }` (produced by the transport). Shown with a retry where the view supports it. |
