import { matchesQueryExpression } from "../query";
import {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  type CursorPage,
  type FlowSuggestionField,
  type FlowSummary,
  type MessageEvent,
  type MessageSuggestionField,
  type MessageListParams,
  type MessageSort,
  type MessageStats,
  type MessageStatus,
  type ScheduledMessage,
} from "../types";
import { getLatestMessageStatus, getQueueName } from "./message";

/** A message as the server stores it: the public fields plus the full event history, which is never sent in lists. */
export type StoredMessage = ScheduledMessage & { events: MessageEvent[] };

/**
 * Filtering, sorting and flow summaries for the messages and flows services. The mock transport
 * uses these to answer requests the way the backend will, so the components never filter.
 */

export function filterMessages<T extends StoredMessage>(
  messages: T[],
  params: MessageListParams,
): T[] {
  const from = params.from
    ? new Date(params.from).getTime()
    : Number.NEGATIVE_INFINITY;
  const to = params.to
    ? new Date(params.to).getTime()
    : Number.POSITIVE_INFINITY;
  const query = params.query?.trim() ?? "";

  return messages
    .filter((message) => {
      if (
        params.flow !== undefined &&
        (message.flow === null || getQueueName(message) !== params.flow)
      )
        return false;
      if (
        params.status !== undefined &&
        getLatestMessageStatus(message) !== params.status
      )
        return false;
      const created = new Date(message.createdAt).getTime();
      if (created < from || created > to) return false;
      return matchesQueryExpression(query, (term) =>
        matchesMessageTerm(message, term),
      );
    })
    .sort((a, b) =>
      sortMessages(a, b, params.sort ?? "created", params.newest ?? true),
    );
}

/**
 * Cursor pagination over an already filtered and sorted list. The cursor is the key of the last
 * item returned, base64url-encoded so clients treat it as opaque. Unknown cursors are rejected.
 * Every list the dashboard reads goes through here, so no list is ever unbounded.
 */
export function paginateItems<T>(
  sorted: T[],
  key: (item: T) => string,
  params: { limit?: number; cursor?: string },
): CursorPage<T> | { error: string } {
  const limit = params.limit ?? DEFAULT_PAGE_SIZE;
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_PAGE_SIZE)
    return { error: `limit must be an integer between 1 and ${MAX_PAGE_SIZE}` };

  let start = 0;
  if (params.cursor) {
    const afterKey = decodeCursor(params.cursor);
    const index =
      afterKey === null
        ? -1
        : sorted.findIndex((item) => key(item) === afterKey);
    if (index < 0) return { error: "Invalid cursor" };
    start = index + 1;
  }

  const items = sorted.slice(start, start + limit);
  const hasMore = start + limit < sorted.length;
  return {
    items,
    nextCursor: hasMore ? encodeCursor(key(items[items.length - 1])) : null,
    total: sorted.length,
  };
}

/** Event history order by time. Ties are broken by id, in the same direction, so cursor pages stay stable. */
export function sortEvents(
  events: MessageEvent[],
  newest = true,
): MessageEvent[] {
  const direction = newest ? 1 : -1;
  return [...events].sort((a, b) => {
    const diff =
      new Date(a.occurredAt).getTime() - new Date(b.occurredAt).getTime();
    if (diff !== 0) return -diff * direction;
    return a.id < b.id ? direction : a.id > b.id ? -direction : 0;
  });
}

/** Newest event as sent in lists and detail responses. */
export function toLatestEvent(
  events: MessageEvent[],
): ScheduledMessage["latestEvent"] {
  const [latest] = sortEvents(events, true);
  return { id: latest.id, type: latest.type, occurredAt: latest.occurredAt };
}

/**
 * Computes the fields derived from the event history (queue name and newest event), so they can
 * never disagree with the history they summarize. Used whenever the server stores a message.
 */
export function deriveMessage(
  message: Omit<StoredMessage, "queueName" | "latestEvent">,
): StoredMessage {
  const newestQueue = sortEvents(message.events, true).find(
    (event): event is Extract<MessageEvent, { type: "queued" | "retry" }> =>
      event.type === "queued" || event.type === "retry",
  );
  return {
    ...message,
    queueName: newestQueue?.data.queue_name ?? "",
    latestEvent: toLatestEvent(message.events),
  };
}

/** Strips the event history so the message matches the public ScheduledMessage shape. */
export function toPublicMessage<T extends StoredMessage>(
  message: T,
): ScheduledMessage {
  const { events: _events, ...publicMessage } = message;
  return publicMessage;
}

/** Counts messages by their latest status. The service computes this so the client never sums full lists. */
export function summarizeMessages(messages: ScheduledMessage[]): MessageStats {
  const counts: Record<MessageStatus, number> = {
    queued: 0,
    processing: 0,
    completed: 0,
    failed: 0,
    cancelled: 0,
  };
  for (const message of messages) counts[getLatestMessageStatus(message)]++;
  return { total: messages.length, counts };
}

function encodeCursor(id: string) {
  return btoa(id).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeCursor(cursor: string): string | null {
  try {
    const base64 = cursor.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(
      base64.length + ((4 - (base64.length % 4)) % 4),
      "=",
    );
    return atob(padded);
  } catch {
    return null;
  }
}

/** Flows in a stable order (flow key, then queue name) so the cursor can address them. */
export function filterFlows(
  flows: FlowSummary[],
  query: string,
): FlowSummary[] {
  return flows
    .filter((flow) =>
      matchesQueryExpression(query, (term) => matchesFlowTerm(term, flow)),
    )
    .sort(
      (a, b) =>
        a.flow.key.localeCompare(b.flow.key) ||
        a.queueName.localeCompare(b.queueName),
    );
}

export function summarizeFlows(messages: StoredMessage[]): FlowSummary[] {
  const summaries = new Map<string, FlowSummary>();
  for (const message of messages) {
    if (message.flow === null) continue;
    const queueName = getQueueName(message);
    if (!queueName) continue;
    const summary = summaries.get(queueName) ?? {
      queueName,
      flow: message.flow,
      messages: 0,
      queued: 0,
      completed: 0,
      failed: 0,
    };
    const status = getLatestMessageStatus(message);
    summary.messages++;
    if (status === "queued") summary.queued++;
    if (status === "completed") summary.completed++;
    if (status === "failed") summary.failed++;
    summaries.set(queueName, summary);
  }
  return [...summaries.values()];
}

function sortMessages(
  a: ScheduledMessage,
  b: ScheduledMessage,
  by: MessageSort,
  newest: boolean,
) {
  const aTime =
    by === "created"
      ? new Date(a.createdAt).getTime()
      : new Date(a.latestEvent.occurredAt).getTime();
  const bTime =
    by === "created"
      ? new Date(b.createdAt).getTime()
      : new Date(b.latestEvent.occurredAt).getTime();
  // Ties are broken by id so cursor pages stay stable when many messages share a timestamp.
  if (aTime !== bTime) return newest ? bTime - aTime : aTime - bTime;
  return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
}

function matchesFlowTerm(term: string, flow: FlowSummary) {
  const separator = term.indexOf(":");
  if (separator < 0)
    return `${flow.flow.key} ${flow.queueName} ${flow.flow.rate} ${flow.flow.period}`
      .toLowerCase()
      .includes(term.toLowerCase());
  const key = term.slice(0, separator).toLowerCase();
  const value = term.slice(separator + 1).toLowerCase();
  if (!value) return false;
  if (key === "key" || key === "flow.key")
    return flow.flow.key.toLowerCase().includes(value);
  if (key === "rate" || key === "flow.rate")
    return String(flow.flow.rate).includes(value);
  if (key === "period" || key === "flow.period")
    return String(flow.flow.period).includes(value);
  return false;
}

function matchesMessageTerm(message: StoredMessage, term: string) {
  const separator = term.indexOf(":");
  if (separator < 0)
    return `${message.id} ${getLatestMessageStatus(message)} ${JSON.stringify(message)}`
      .toLowerCase()
      .includes(term.toLowerCase());
  const key = term.slice(0, separator).toLowerCase();
  const rawValue = term.slice(separator + 1);
  const value = rawValue.toLowerCase();
  if (!value) return false;
  if (/^(body|headers)\.(ciphertext|nonce)(\.|$)/.test(key)) return false;
  if (key === "events.latest_type" || key === "latest_type") {
    const status = value === "canceled" ? "cancelled" : value;
    return getLatestMessageStatus(message) === status;
  }
  if (key === "status" && value === "processing")
    return message.events.some((event) => event.type === "processing");
  if (key === "date") return matchDateRange(message, rawValue);
  if (
    [
      "created_at",
      "expires_at",
      "events.occurred_at",
      "events_at",
      "event_at",
    ].includes(key) &&
    value.includes("..")
  )
    return matchDateRange(message, `${key}:${rawValue}`);
  return getFieldValues(message, key).some(
    (item) =>
      item !== null &&
      typeof item !== "object" &&
      String(item).toLowerCase().includes(value),
  );
}

function getFieldValues(record: unknown, path: string): unknown[] {
  const aliases: Record<string, string> = {
    _id: "id",
    created_at: "createdAt",
    expires_at: "expiresAt",
    "events.occurred_at": "events.occurredAt",
    events_at: "events.occurredAt",
    event_at: "events.occurredAt",
    "events.data.queue_name": "events.data.queue_name",
  };
  const resolvedPath = aliases[path] ?? path;
  return resolvedPath.split(".").reduce<unknown[]>(
    (values, segment) =>
      values.flatMap((value) => {
        if (Array.isArray(value))
          return value.flatMap((item) => getFieldValues(item, segment));
        if (value !== null && typeof value === "object") {
          const source = value as Record<string, unknown>;
          if (segment in source) return [source[segment]];
          if (segment === "occurredAt" && "occurred_at" in source)
            return [source.occurred_at];
        }
        return [];
      }),
    [record],
  );
}

function matchDateRange(message: StoredMessage, expression: string) {
  const [path, range] = expression.includes(":")
    ? [
        expression.slice(0, expression.indexOf(":")),
        expression.slice(expression.indexOf(":") + 1),
      ]
    : ["", expression];
  const separator = range.indexOf("..");
  if (separator < 0) return false;
  const startText = range.slice(0, separator);
  const endText = range.slice(separator + 2);
  const start =
    startText === "*"
      ? Number.NEGATIVE_INFINITY
      : new Date(
          startText.includes("T") ? startText : `${startText}T00:00:00`,
        ).getTime();
  const end =
    endText === "*"
      ? Number.POSITIVE_INFINITY
      : new Date(
          endText.includes("T") ? endText : `${endText}T23:59:59.999`,
        ).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return false;
  return getFieldValues(message, path).some((value) => {
    const time =
      typeof value === "string" || typeof value === "number"
        ? new Date(value).getTime()
        : Number.NaN;
    return time >= start && time <= end;
  });
}

/**
 * Distinct values of one message field that contain `prefix`, sorted, at most `limit`. Computed over
 * every stored message, so the suggestions cover the whole dataset, not a page.
 */
export function suggestMessageValues(
  messages: StoredMessage[],
  field: MessageSuggestionField,
  prefix: string,
  limit: number,
): string[] {
  const values = new Set<string>();
  for (const message of messages) {
    const raw =
      field === "events.latest_type"
        ? [message.latestEvent.type]
        : getFieldValues(message, field);
    for (const value of raw) {
      if (
        value === null ||
        value === undefined ||
        typeof value === "object" ||
        value === ""
      )
        continue;
      values.add(String(value));
    }
  }
  return pickValues([...values], prefix, limit);
}

export function suggestFlowValues(
  flows: FlowSummary[],
  field: FlowSuggestionField,
  prefix: string,
  limit: number,
): string[] {
  const values = new Set(
    flows.map((flow) =>
      String(
        field === "key"
          ? flow.flow.key
          : field === "rate"
            ? flow.flow.rate
            : flow.flow.period,
      ),
    ),
  );
  return pickValues([...values], prefix, limit);
}

function pickValues(values: string[], prefix: string, limit: number): string[] {
  const needle = prefix.toLowerCase();
  return values
    .filter((value) => value.toLowerCase().includes(needle))
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }))
    .slice(0, limit);
}
