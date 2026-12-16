# Engine

The engine is the Rust library that accepts HTTP messages, schedules their
delivery, and sends them to their destination. It uses MongoDB to store messages
and events, and Redis with BullMQ workers to queue and process jobs. It can
delay delivery, retry failed requests, and apply rate limits to groups of jobs.
Worker concurrency is configured by the server.

## Modules

- `crypto`: AES-256-GCM encryption for stored message bodies and ES256 signing
  for short-lived JWTs sent with delivery requests.
- `database`: MongoDB connection and message/event persistence.
- `models`: Message, retry, flow-control, event, and persistence data types.
- `bin`: Commands for generating encryption and signing keys.

## Key generation

Generate keys from the workspace root:

```sh
cargo run -p engine --bin gen_encryption_key
cargo run -p engine --bin gen_signing_key
```

Keep the generated values secret. Message bodies are encrypted before they are
stored. The signing key creates JWTs for delivery requests; the token audience
is the destination URL and its claims include a SHA-256 body hash when a body
is present.

## Message and event retention

The database creates a MongoDB TTL index on the `expires_at` field for both the
`messages` and `events` collections. The field is an optional BSON date; the
index uses that date as the absolute expiration time. If an existing index
conflicts with the required TTL index, database initialization returns an error.

When a message completes, is canceled, or fails without another retry, the
engine sets `expires_at` to the current time plus `documents_age_days` on the
message and its events. `DatabaseOptions.documents_age_days` defaults to 30.
When the message is queued, processing, or fails with another retry due, the
engine unsets `expires_at` on the message and its existing events so they are
not removed while work is still pending.

MongoDB removes expired documents asynchronously, so a document may remain for
a short time after its expiration date.
