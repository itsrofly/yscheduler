import type { CursorPage } from './api';

export type MessageStatus = 'queued' | 'processing' | 'completed' | 'failed' | 'cancelled';
export type EventKind = 'queued' | 'processing' | 'failed' | 'completed' | 'uncaught_failure' | 'retry' | 'canceled';

export type MessageEventBase = { id: string; occurredAt: string };

export type MessageEventType = MessageEvent['type'];

/** Summary of the newest event, carried on every message so lists never need the full history. */
export type LatestMessageEvent = { id: string; type: MessageEventType; occurredAt: string };

export type MessageEvent =
    | (MessageEventBase & { type: 'queued' | 'retry'; data: { queue_name: string } })
    | (MessageEventBase & { type: 'processing'; data: { attempt: number } })
    | (MessageEventBase & { type: 'failed'; data: { attempt: number; remaining_attempts: number; reason: string } })
    | (MessageEventBase & { type: 'completed'; data: { attempts: number; response: string; status: string } })
    | (MessageEventBase & { type: 'uncaught_failure'; data: { reason: string } })
    | (MessageEventBase & { type: 'canceled' });

export type FlowControl = { key: string; rate: number; period: number; concurrency?: number };
export type EncryptedData = { ciphertext: number[]; nonce: number[]; version: string };
export type RetryPolicy = { attempts: number; delay: number; strategy: 'fixed' | 'exponential' };
export type RetryRequest = { attempts: number; delay: number; strategy?: 'fixed' | 'exponential' };

export type MessageId = { id: string };

export type CreateMessageRequest = {
    url: string;
    method: string;
    headers?: Record<string, string[]>;
    body?: string | null;
    flow?: FlowControl | null;
    retry?: RetryRequest | null;
    delay?: number | null;
};

export type ScheduledMessage = {
    id: string;
    url: string;
    method: string;
    headers: EncryptedData | null;
    body: EncryptedData | null;
    flow: FlowControl | null;
    retry: RetryPolicy;
    delay: number;
    createdAt: string;
    expiresAt: string;
    status: MessageStatus;
    attemptsMade: number;
    response?: string;
    /** Queue the message belongs to (hash of its flow, or the default queue). */
    queueName: string;
    /** Newest event. The full history is paginated through GET /messages/{id}/events. */
    latestEvent: LatestMessageEvent;
};

export type MessageSort = 'created' | 'event';

/** Filters the messages service evaluates. Every field is optional; omitted fields do not filter. */
export type MessageListParams = {
    /** Query-language expression, for example `events.latest_type:failed and method:POST`. */
    query?: string;
    sort?: MessageSort;
    newest?: boolean;
    /** Lower bound on createdAt (datetime-local or ISO). */
    from?: string;
    /** Upper bound on createdAt (datetime-local or ISO). */
    to?: string;
    /** Queue name of a flow. */
    flow?: string;
    status?: MessageStatus;
    /** Page size. Defaults to DEFAULT_PAGE_SIZE and is capped at MAX_PAGE_SIZE. */
    limit?: number;
    /** Opaque cursor returned as `nextCursor` by the previous page. */
    cursor?: string;
};

export type FlowSummary = {
    queueName: string;
    flow: FlowControl;
    messages: number;
    queued: number;
    completed: number;
    failed: number;
};

/** Params for the flow list. */
export type FlowListParams = {
    /** Flow search expression, for example `key:orders`. */
    query?: string;
    limit?: number;
    cursor?: string;
};

export type MessagePage = CursorPage<ScheduledMessage>;
export type MessageEventPage = CursorPage<MessageEvent>;
export type FlowPage = CursorPage<FlowSummary>;

/** Aggregated counts for a date range, computed by the service (never by summing a list on the client). */
export type MessageStats = {
    total: number;
    counts: Record<MessageStatus, number>;
};

/**
 * Fields whose values the messages suggestion service can list. Anything else is rejected with 400.
 * Enum fields such as `events.latest_type` and `retry.strategy` are listed in the UI, not fetched.
 */
export const MESSAGE_SUGGESTION_FIELDS = [
    '_id', 'url', 'method', 'body.version', 'headers.version', 'flow.key', 'flow.rate', 'flow.period',
    'retry.attempts', 'retry.delay', 'delay', 'events.latest_type', 'events.data.queue_name', 'events.data.attempt',
    'events.data.remaining_attempts', 'events.data.reason', 'events.data.status', 'events.data.response',
] as const;
export type MessageSuggestionField = (typeof MESSAGE_SUGGESTION_FIELDS)[number];

/** Fields whose values the flows suggestion service can list. */
export const FLOW_SUGGESTION_FIELDS = ['key', 'rate', 'period'] as const;
export type FlowSuggestionField = (typeof FLOW_SUGGESTION_FIELDS)[number];

/** Suggestions are a bounded lookup, not a list: no cursor. */
export const DEFAULT_SUGGESTION_LIMIT = 20;
export const MAX_SUGGESTION_LIMIT = 50;

export type ValueSuggestions = {
    /** Distinct values that contain `prefix` (case-insensitive), sorted, at most `limit` long. */
    values: string[];
};

/** Params of GET messages/suggestions and GET flows/suggestions. */
export type SuggestionParams = {
    field: string;
    /** Text the value must contain. Empty returns the first values. */
    prefix?: string;
    limit?: number;
};

/** Event history order. Newest first is the default. */
export type MessageEventListParams = {
    /** Page size. Defaults to DEFAULT_PAGE_SIZE and is capped at MAX_PAGE_SIZE. */
    limit?: number;
    cursor?: string;
    /** `true` (default): newest first. `false`: oldest first. */
    newest?: boolean;
};
