import {
  DEFAULT_SUGGESTION_LIMIT,
  FLOW_SUGGESTION_FIELDS,
  MAX_SUGGESTION_LIMIT,
  MESSAGE_SUGGESTION_FIELDS,
  type ApiTokenKind,
  type ApiTokenStatus,
  type CreateMessageRequest,
  type EncryptedData,
  type IssuedApiToken,
  type MessageEventListParams,
  type MessageListParams,
  type MessageSort,
  type MessageStatus,
  type ScheduledMessage,
  type User,
  type ValueSuggestions,
} from "../types";
import { getQueueName } from "../utils/message";
import {
  deriveMessage,
  filterFlows,
  filterMessages,
  paginateItems,
  sortEvents,
  suggestFlowValues,
  suggestMessageValues,
  summarizeFlows,
  summarizeMessages,
  toPublicMessage,
  type StoredMessage,
} from "../utils/message-query";
import { cloneMessages, defaultQueueName, initialMessages } from "./messages";
import { mockUser } from "./users";

/*
 * Simulated backend. Every route below mirrors the contract in docs/api-contract.md, including
 * validation, pagination limits, authentication and error bodies. Components never import this
 * file; they only reach it through services/config.ts.
 *
 * MOCK ONLY: the password below exists so the login flow can be exercised without a backend. The
 * real administrator password is configured through an environment variable on the backend.
 */
export const MOCK_ADMIN_PASSWORD = "password";

/** Sessions expire after this long without a new login, like the planned backend session TTL. */
const SESSION_TTL_MS = 30 * 60_000;

// The server keeps every event. Responses carry only the newest event (`latestEvent`); the full
// history is served page by page from GET messages/{id}/events.
let mockMessages: StoredMessage[] = cloneMessages(initialMessages);
let mockSession: { user: User; expiresAt: number } | null = null;
// Only the current value of each token exists. Regenerating replaces it, so the previous value
// stops matching and can no longer be revealed, mirroring backend revocation.
const mockTokens: Record<
  ApiTokenKind,
  { token: string; createdAt: string } | null
> = { dashboard: null };

const delay = (ms = 180) =>
  new Promise((resolve) => window.setTimeout(resolve, ms));

export async function mockFetch(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  await delay();
  const method = (init.method ?? "GET").toUpperCase();
  const [rawPath, rawSearch = ""] = path.split("?");
  const url = rawPath.replace(/^\/+/, "");
  const search = new URLSearchParams(rawSearch);

  if (url === "health" && method === "GET")
    return new Response(null, { status: 200 });

  if (url === "auth/login" && method === "POST") {
    const { password } = readBody<{ password?: string }>(init);
    if (password !== MOCK_ADMIN_PASSWORD)
      return jsonResponse({ error: "Invalid password" }, 401);
    mockSession = { user: mockUser, expiresAt: Date.now() + SESSION_TTL_MS };
    return jsonResponse(mockUser);
  }
  if (url === "auth/logout" && method === "POST") {
    mockSession = null;
    return new Response(null, { status: 204 });
  }

  // Every other route needs a live session. Expired sessions are dropped, as the backend would.
  if (!mockSession || mockSession.expiresAt <= Date.now()) {
    mockSession = null;
    return jsonResponse(
      { error: "Your session has expired. Log in again." },
      401,
    );
  }
  mockSession.expiresAt = Date.now() + SESSION_TTL_MS;

  if (url === "user" && method === "GET") return jsonResponse(mockSession.user);

  if (url === "messages/stats" && method === "GET") {
    const { from, to } = readMessageParams(search);
    return jsonResponse(
      summarizeMessages(filterMessages(mockMessages, { from, to })),
    );
  }

  if (url === "messages/suggestions" && method === "GET") {
    const params = readSuggestionParams(search, MESSAGE_SUGGESTION_FIELDS);
    if ("error" in params) return jsonResponse({ error: params.error }, 400);
    const values = suggestMessageValues(
      mockMessages,
      params.field as (typeof MESSAGE_SUGGESTION_FIELDS)[number],
      params.prefix,
      params.limit,
    );
    return jsonResponse({ values } satisfies ValueSuggestions);
  }

  if (url === "messages" && method === "GET") {
    const params = readMessageParams(search);
    const page = paginateItems(
      filterMessages(mockMessages, params),
      (message) => message.id,
      params,
    );
    if ("error" in page) return jsonResponse({ error: page.error }, 400);
    return jsonResponse({
      items: page.items.map(toPublicMessage),
      nextCursor: page.nextCursor,
      total: page.total,
    });
  }
  if (url === "messages" && method === "POST") {
    const draft = readBody<
      CreateMessageRequest & {
        flow: ScheduledMessage["flow"];
        retry: ScheduledMessage["retry"];
        delay: number;
      }
    >(init);
    if (!draft.url?.trim())
      return jsonResponse({ error: "URL is required" }, 400);
    const createdAt = new Date().toISOString();
    const queueName = draft.flow
      ? await hashFlow(draft.flow)
      : defaultQueueName;
    const message = deriveMessage({
      id: generateId(),
      url: draft.url,
      method: draft.method,
      headers: draft.headers
        ? await encryptPayload(JSON.stringify(draft.headers))
        : null,
      body: draft.body ? await encryptPayload(draft.body) : null,
      flow: draft.flow,
      retry: draft.retry,
      delay: draft.delay,
      createdAt,
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60_000).toISOString(),
      status: "queued",
      attemptsMade: 0,
      events: [
        {
          id: generateId(),
          type: "queued",
          occurredAt: createdAt,
          data: { queue_name: queueName },
        },
      ],
    });
    mockMessages = [message, ...mockMessages];
    return jsonResponse({ id: message.id }, 201);
  }

  const tokenMatch = /^tokens\/([^/]+)(?:\/(reveal|regenerate))?$/.exec(url);
  if (tokenMatch) {
    const [, rawKind, action] = tokenMatch;
    if (rawKind !== "dashboard")
      return jsonResponse({ error: "Token not found" }, 404);
    return handleToken(action, method);
  }

  const messageMatch = /^messages\/([^/]+)(?:\/([^/]+))?$/.exec(url);
  if (messageMatch) {
    const [, id, action] = messageMatch;
    const index = mockMessages.findIndex((message) => message.id === id);
    if (index < 0) return jsonResponse({ error: "Message not found" }, 404);

    const message = mockMessages[index];

    if (action === "events" && method === "GET") {
      const params = readPageParams(search);
      const page = paginateItems(
        sortEvents(message.events, params.newest ?? true),
        (event) => event.id,
        params,
      );
      if ("error" in page) return jsonResponse({ error: page.error }, 400);
      return jsonResponse(page);
    }
    if (action === "retry" && method === "POST") {
      const queueName = getQueueName(message);
      mockMessages[index] = deriveMessage({
        ...message,
        status: "queued",
        attemptsMade: 0,
        events: [
          ...message.events,
          {
            id: generateId(),
            type: "retry",
            occurredAt: new Date().toISOString(),
            data: { queue_name: queueName },
          },
        ],
      });
      return jsonResponse(toPublicMessage(mockMessages[index]));
    }
    if (!action && method === "DELETE") {
      mockMessages[index] = deriveMessage({
        ...message,
        status: "cancelled",
        events: [
          ...message.events,
          {
            id: generateId(),
            type: "canceled",
            occurredAt: new Date().toISOString(),
          },
        ],
      });
      return new Response(null, { status: 204 });
    }
    if (!action && method === "GET")
      return jsonResponse(toPublicMessage(message));
    if (!action && method === "PATCH") {
      const payload = readBody<Partial<ScheduledMessage>>(init);
      // The history and the values derived from it cannot be edited through PATCH.
      mockMessages[index] = deriveMessage({
        ...message,
        ...payload,
        id: message.id,
        events: message.events,
      });
      return jsonResponse(toPublicMessage(mockMessages[index]));
    }
  }

  if (url === "flows" && method === "GET") {
    const params = {
      query: search.get("query") ?? "",
      ...readPageParams(search),
    };
    const page = paginateItems(
      filterFlows(summarizeFlows(mockMessages), params.query),
      (flow) => flow.queueName,
      params,
    );
    if ("error" in page) return jsonResponse({ error: page.error }, 400);
    return jsonResponse(page);
  }

  if (url === "flows/suggestions" && method === "GET") {
    const params = readSuggestionParams(search, FLOW_SUGGESTION_FIELDS);
    if ("error" in params) return jsonResponse({ error: params.error }, 400);
    const values = suggestFlowValues(
      summarizeFlows(mockMessages),
      params.field as (typeof FLOW_SUGGESTION_FIELDS)[number],
      params.prefix,
      params.limit,
    );
    return jsonResponse({ values } satisfies ValueSuggestions);
  }

  const flowMatch = /^flows\/([^/]+)$/.exec(url);
  if (flowMatch && method === "GET") {
    const flow = summarizeFlows(mockMessages).find(
      (summary) => summary.queueName === flowMatch[1],
    );
    if (!flow) return jsonResponse({ error: "Flow not found" }, 404);
    return jsonResponse(flow);
  }

  return jsonResponse({ error: "Endpoint not found" }, 404);
}

/**
 * Token routes, all of which need a session (the short-lived token issued after the administrator password):
 *   GET  tokens/dashboard               status and masked value (never the raw token)
 *   POST tokens/dashboard               generate; 409 when one already exists
 *   POST tokens/dashboard/regenerate    replace; the previous value stops working; 404 when none
 *   POST tokens/dashboard/reveal        raw token for the dashboard to show or copy; 404 when none
 */
function handleToken(action: string | undefined, method: string): Response {
  const current = mockTokens.dashboard;

  if (!action && method === "GET")
    return jsonResponse(tokenStatus("dashboard"));

  if (!action && method === "POST") {
    if (current)
      return jsonResponse(
        { error: "A token already exists. Regenerate it instead." },
        409,
      );
    return jsonResponse(issueToken("dashboard"), 201);
  }

  if (action === "regenerate" && method === "POST") {
    if (!current) return jsonResponse({ error: "No token exists yet" }, 404);
    return jsonResponse(issueToken("dashboard"));
  }

  if (action === "reveal" && method === "POST") {
    if (!current) return jsonResponse({ error: "No token exists yet" }, 404);
    return jsonResponse({ token: current.token });
  }

  return jsonResponse({ error: "Endpoint not found" }, 404);
}

function tokenStatus(kind: ApiTokenKind): ApiTokenStatus {
  const current = mockTokens[kind];
  if (!current) return { kind, exists: false };
  return {
    kind,
    exists: true,
    masked: maskToken(current.token),
    createdAt: current.createdAt,
  };
}

function issueToken(kind: ApiTokenKind): IssuedApiToken {
  const token = `ys_dash_${randomHex(32)}`;
  mockTokens[kind] = { token, createdAt: new Date().toISOString() };
  return { ...tokenStatus(kind), token };
}

function maskToken(token: string) {
  const underscore = token.indexOf("_", token.indexOf("_") + 1);
  return `${token.slice(0, underscore + 1)}••••••••${token.slice(-4)}`;
}

function readMessageParams(search: URLSearchParams): MessageListParams {
  const get = (key: string) => search.get(key) || undefined;
  const limit = search.get("limit");
  return {
    query: get("query"),
    sort: get("sort") as MessageSort | undefined,
    newest: search.has("newest") ? search.get("newest") === "true" : undefined,
    from: get("from"),
    to: get("to"),
    flow: get("flow"),
    status: get("status") as MessageStatus | undefined,
    limit: limit === null ? undefined : Number(limit),
    cursor: get("cursor"),
  };
}

function readPageParams(search: URLSearchParams): MessageEventListParams {
  const limit = search.get("limit");
  return {
    limit: limit === null ? undefined : Number(limit),
    cursor: search.get("cursor") || undefined,
    newest: search.has("newest") ? search.get("newest") === "true" : undefined,
  };
}

/** Validates a suggestion lookup against the field allowlist and the bounded limit. */
function readSuggestionParams(
  search: URLSearchParams,
  allowed: readonly string[],
): { field: string; prefix: string; limit: number } | { error: string } {
  const field = search.get("field") ?? "";
  if (!allowed.includes(field))
    return { error: `Field "${field}" cannot be suggested` };
  const rawLimit = search.get("limit");
  const limit = rawLimit === null ? DEFAULT_SUGGESTION_LIMIT : Number(rawLimit);
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_SUGGESTION_LIMIT)
    return {
      error: `limit must be an integer between 1 and ${MAX_SUGGESTION_LIMIT}`,
    };
  return { field, prefix: search.get("prefix") ?? "", limit };
}

function readBody<T>(init: RequestInit): T {
  return JSON.parse(String(init.body ?? "{}")) as T;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function randomHex(bytes: number) {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

function generateId() {
  return randomHex(12);
}

async function hashFlow(flow: ScheduledMessage["flow"]): Promise<string> {
  if (!flow) return defaultQueueName;
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify(flow)),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

async function encryptPayload(plaintext: string): Promise<EncryptedData> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt"],
  );
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(plaintext),
  );
  return {
    ciphertext: Array.from(new Uint8Array(ciphertext)),
    nonce: Array.from(iv),
    version: "v1",
  };
}
