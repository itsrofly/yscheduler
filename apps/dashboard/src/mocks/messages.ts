import type { EncryptedData, MessageEvent, MessageStatus } from "../types";
import { deriveMessage, type StoredMessage } from "../utils/message-query";

const ago = (minutes: number) =>
  new Date(Date.now() - minutes * 60_000).toISOString();
const expiresIn = (minutes: number) =>
  new Date(Date.now() - minutes * 60_000 + 30 * 24 * 60 * 60_000).toISOString();

export const defaultQueueName =
  "37a8eec1ce19687d132fe29051dca629d164e2c4958ba141d5f4133a33f0688f";

const queueNames = {
  orders: "bd41eacda88df3082b786be12649da37efa3c00cbb7137456dc6eec306b0d691",
  billing: "5dc29e688cc4cbef21de4d08bdcf190f45cde209cea5aa39e187fc9f6ef1a257",
  users: "d04312719805f865611036551d7231f8a93b7d8ac47e4c4817d627467aef45",
};

const encryptedBodies: EncryptedData[] = [
  {
    ciphertext: [171, 45, 98, 211, 16, 93, 204, 74, 62, 191, 8, 145],
    nonce: [28, 196, 74, 5, 226, 31, 88, 132, 9, 170, 61, 201],
    version: "v1",
  },
  {
    ciphertext: [95, 220, 4, 187, 139, 54, 173, 21, 64, 227, 119, 8],
    nonce: [203, 47, 150, 12, 118, 49, 205, 87, 234, 93, 5, 166],
    version: "v1",
  },
  {
    ciphertext: [236, 107, 30, 82, 9, 193, 244, 67, 151, 60, 211, 25],
    nonce: [61, 18, 220, 105, 173, 42, 87, 2, 146, 216, 73, 193],
    version: "v1",
  },
  {
    ciphertext: [49, 177, 82, 14, 201, 88, 140, 3, 125, 232, 57, 164],
    nonce: [112, 33, 187, 64, 11, 219, 144, 79, 20, 198, 102, 241],
    version: "v1",
  },
  {
    ciphertext: [142, 6, 249, 57, 113, 204, 39, 180, 95, 20, 163, 72],
    nonce: [229, 71, 16, 190, 53, 144, 7, 211, 82, 39, 168, 4],
    version: "v1",
  },
  {
    ciphertext: [17, 214, 103, 189, 4, 152, 62, 235, 119, 34, 196, 81],
    nonce: [87, 236, 41, 154, 3, 187, 222, 65, 123, 95, 240],
    version: "v1",
  },
];

const encryptedHeaders: EncryptedData[] = [
  {
    ciphertext: [
      2, 163, 25, 58, 119, 164, 211, 125, 246, 146, 178, 234, 237, 209, 179, 96,
      239, 82, 139, 151, 171, 24, 25, 237, 237, 65, 255, 120, 5, 211, 64, 226,
      159, 230, 89, 218, 59, 62, 74, 178, 147, 135, 8, 166, 27, 254, 237, 198,
    ],
    nonce: [112, 69, 205, 141, 219, 161, 162, 15, 85, 134, 8, 163],
    version: "v1",
  },
  {
    ciphertext: [
      252, 180, 114, 194, 235, 48, 15, 8, 122, 129, 82, 145, 10, 170, 44, 73,
      157, 138, 8, 193, 45, 199, 242, 92, 145, 17, 239, 132, 199, 225, 5, 159,
      173, 8, 125, 1, 91, 218, 151, 76, 79, 26, 172, 42, 175, 223, 139, 113,
    ],
    nonce: [61, 132, 89, 248, 240, 155, 97, 217, 10, 202, 218, 24],
    version: "v1",
  },
  {
    ciphertext: [
      117, 1, 239, 181, 220, 162, 96, 94, 196, 33, 105, 146, 160, 154, 250, 193,
      176, 73, 73, 76, 12, 20, 88, 138, 229, 199, 119, 135, 149, 165, 26, 123,
      22, 12, 232, 117, 39, 23, 42, 20, 14, 18, 188, 49, 111, 226, 158, 249,
    ],
    nonce: [140, 204, 132, 184, 155, 128, 122, 68, 84, 38, 218, 231],
    version: "v1",
  },
  {
    ciphertext: [
      1, 251, 35, 29, 9, 19, 138, 178, 171, 181, 85, 102, 10, 89, 129, 145, 151,
      79, 55, 50, 222, 92, 103, 191, 87, 6, 101, 247, 207, 101, 110, 155, 47,
      209, 73, 226, 61, 186, 43, 146, 125, 37, 206, 210, 245, 45, 0, 108,
    ],
    nonce: [248, 118, 201, 136, 19, 126, 147, 120, 25, 136, 144, 87],
    version: "v1",
  },
  {
    ciphertext: [
      59, 127, 13, 88, 216, 71, 152, 230, 31, 183, 197, 218, 78, 230, 156, 141,
      84, 84, 72, 144, 190, 47, 228, 140, 90, 180, 104, 203, 241, 156, 228, 66,
      102, 242, 134, 130, 4, 35, 247, 186, 40, 56, 255, 133, 43, 64, 190, 108,
    ],
    nonce: [27, 205, 141, 130, 166, 196, 65, 63, 37, 165, 73, 244],
    version: "v1",
  },
  {
    ciphertext: [
      224, 174, 215, 102, 29, 238, 199, 118, 136, 21, 152, 114, 29, 165, 8, 23,
      241, 38, 248, 158, 21, 200, 32, 106, 107, 218, 212, 221, 54, 31, 222, 222,
      161, 59, 42, 229, 70, 15, 61, 11, 88, 49, 248, 96, 38, 39, 30, 132,
    ],
    nonce: [208, 174, 7, 178, 108, 236, 98, 251, 178, 244, 161, 71],
    version: "v1",
  },
];

const handwrittenMessages: Omit<StoredMessage, "queueName" | "latestEvent">[] =
  [
    {
      id: "65f1a0017f3a91c2a0000001",
      url: "https://api.acme.io/hooks/orders",
      method: "POST",
      headers: encryptedHeaders[0],
      flow: { key: "orders", rate: 10, period: 1000 },
      retry: { attempts: 5, delay: 5000, strategy: "exponential" },
      delay: 0,
      status: "queued",
      createdAt: ago(2),
      expiresAt: expiresIn(2),
      attemptsMade: 0,
      body: encryptedBodies[0],
      events: [
        {
          id: "evt_1",
          type: "queued",
          occurredAt: ago(2),
          data: { queue_name: queueNames.orders },
        },
      ],
    },
    {
      id: "65f1a0022b8e4d10a0000002",
      url: "https://hooks.stripe.com/billing",
      method: "POST",
      headers: encryptedHeaders[1],
      flow: { key: "billing", rate: 5, period: 1000 },
      retry: { attempts: 3, delay: 3000, strategy: "exponential" },
      delay: 0,
      status: "failed",
      createdAt: ago(8),
      expiresAt: expiresIn(8),
      attemptsMade: 3,
      response: "504 Gateway Timeout",
      body: encryptedBodies[1],
      events: [
        {
          id: "evt_2",
          type: "queued",
          occurredAt: ago(8),
          data: { queue_name: queueNames.billing },
        },
        {
          id: "evt_3",
          type: "processing",
          occurredAt: ago(7),
          data: { attempt: 1 },
        },
        {
          id: "evt_4",
          type: "failed",
          occurredAt: ago(6),
          data: {
            attempt: 1,
            remaining_attempts: 2,
            reason: "504 Gateway Timeout",
          },
        },
        {
          id: "evt_5",
          type: "processing",
          occurredAt: ago(4),
          data: { attempt: 2 },
        },
        {
          id: "evt_5b",
          type: "failed",
          occurredAt: ago(3),
          data: {
            attempt: 2,
            remaining_attempts: 1,
            reason: "504 Gateway Timeout",
          },
        },
        {
          id: "evt_5c",
          type: "processing",
          occurredAt: ago(2),
          data: { attempt: 3 },
        },
        {
          id: "evt_5d",
          type: "failed",
          occurredAt: ago(1),
          data: {
            attempt: 3,
            remaining_attempts: 0,
            reason: "504 Gateway Timeout",
          },
        },
      ],
    },
    {
      id: "65f1a00364cd0fa8a0000003",
      url: "https://api.acme.io/hooks/users",
      method: "PUT",
      headers: encryptedHeaders[2],
      flow: { key: "users", rate: 2, period: 5000 },
      retry: { attempts: 5, delay: 5000, strategy: "fixed" },
      delay: 0,
      status: "completed",
      createdAt: ago(16),
      expiresAt: expiresIn(16),
      attemptsMade: 1,
      response: "200 OK",
      body: encryptedBodies[2],
      events: [
        {
          id: "evt_6",
          type: "queued",
          occurredAt: ago(16),
          data: { queue_name: queueNames.users },
        },
        {
          id: "evt_7",
          type: "processing",
          occurredAt: ago(15.1),
          data: { attempt: 1 },
        },
        {
          id: "evt_7b",
          type: "completed",
          occurredAt: ago(15),
          data: {
            attempts: 1,
            status: "200 OK",
            response: '{"received":true}',
          },
        },
      ],
    },
    {
      id: "65f1a004a570c311a0000004",
      url: "https://partner.example.com/events",
      method: "POST",
      headers: encryptedHeaders[3],
      flow: null,
      retry: { attempts: 4, delay: 2000, strategy: "fixed" },
      delay: 0,
      status: "queued",
      createdAt: ago(24),
      expiresAt: expiresIn(24),
      attemptsMade: 1,
      body: encryptedBodies[3],
      events: [
        {
          id: "evt_8",
          type: "queued",
          occurredAt: ago(24),
          data: { queue_name: defaultQueueName },
        },
        {
          id: "evt_9",
          type: "processing",
          occurredAt: ago(19.1),
          data: { attempt: 1 },
        },
        {
          id: "evt_9b",
          type: "failed",
          occurredAt: ago(19),
          data: {
            attempt: 1,
            remaining_attempts: 3,
            reason: "Connection reset",
          },
        },
      ],
    },
    {
      id: "65f1a005b1935e6fa0000005",
      url: "https://hooks.stripe.com/billing",
      method: "POST",
      headers: encryptedHeaders[4],
      flow: { key: "billing", rate: 5, period: 1000 },
      retry: { attempts: 3, delay: 3000, strategy: "exponential" },
      delay: 0,
      status: "completed",
      createdAt: ago(39),
      expiresAt: expiresIn(39),
      attemptsMade: 1,
      response: "200 OK",
      body: encryptedBodies[4],
      events: [
        {
          id: "evt_10",
          type: "queued",
          occurredAt: ago(39),
          data: { queue_name: queueNames.billing },
        },
        {
          id: "evt_11",
          type: "processing",
          occurredAt: ago(38.1),
          data: { attempt: 1 },
        },
        {
          id: "evt_11b",
          type: "completed",
          occurredAt: ago(38),
          data: {
            attempts: 1,
            status: "200 OK",
            response: '{"received":true}',
          },
        },
      ],
    },
    {
      id: "65f1a006c81f029aa0000006",
      url: "https://api.acme.io/hooks/orders",
      method: "POST",
      headers: encryptedHeaders[5],
      flow: { key: "orders", rate: 10, period: 1000 },
      retry: { attempts: 5, delay: 5000, strategy: "exponential" },
      delay: 0,
      status: "queued",
      createdAt: ago(53),
      expiresAt: expiresIn(53),
      attemptsMade: 0,
      body: encryptedBodies[5],
      events: [
        {
          id: "evt_12",
          type: "queued",
          occurredAt: ago(53),
          data: { queue_name: queueNames.orders },
        },
      ],
    },
  ];

// Sample data so every cursor list spans several pages: 30 flows; 60 messages, where flow-01 has 31 of
// them (the flow message list pages); and one message with 61 events (the event history pages).
type SeedMessage = Omit<StoredMessage, "queueName" | "latestEvent">;

const generatedFlows = Array.from({ length: 30 }, (_, index) => ({
  key: `flow-${String(index + 1).padStart(2, "0")}`,
  rate: 1 + (index % 4) * 5,
  period: index % 2 === 0 ? 1000 : 5000,
}));

// Stands in for the SHA-256 flow hash: 64 hex characters, stable for the same key.
const queueNameFor = (key: string) =>
  Array.from({ length: 8 }, (_, round) => {
    let hash = 0x811c9dc5 ^ round;
    for (const char of key)
      hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193);
    return (hash >>> 0).toString(16).padStart(8, "0");
  }).join("");

function generatedMessage(index: number): SeedMessage {
  const flow = index < 30 ? generatedFlows[index] : generatedFlows[0];
  const queueName = queueNameFor(flow.key);
  const minutesAgo = 10 + index * 40;
  const at = (offset: number) => ago(minutesAgo - offset);
  const id = `65f2c0${index.toString(16).padStart(6, "0")}${"0".repeat(12)}`;
  const queued: MessageEvent = {
    id: `evt_g${index}_0`,
    type: "queued",
    occurredAt: at(0),
    data: { queue_name: queueName },
  };
  const shape = index % 4;

  const shapes: Record<
    number,
    {
      events: MessageEvent[];
      status: MessageStatus;
      attemptsMade: number;
      response?: string;
    }
  > = {
    0: {
      events: [
        queued,
        {
          id: `evt_g${index}_1`,
          type: "processing",
          occurredAt: at(0.1),
          data: { attempt: 1 },
        },
        {
          id: `evt_g${index}_2`,
          type: "completed",
          occurredAt: at(0.2),
          data: {
            attempts: 1,
            status: "200 OK",
            response: '{"received":true}',
          },
        },
      ],
      status: "completed",
      attemptsMade: 1,
      response: "200 OK",
    },
    1: {
      events: [
        queued,
        {
          id: `evt_g${index}_1`,
          type: "processing",
          occurredAt: at(0.1),
          data: { attempt: 1 },
        },
        {
          id: `evt_g${index}_2`,
          type: "failed",
          occurredAt: at(0.2),
          data: {
            attempt: 1,
            remaining_attempts: 1,
            reason: "504 Gateway Timeout",
          },
        },
        {
          id: `evt_g${index}_3`,
          type: "processing",
          occurredAt: at(0.3),
          data: { attempt: 2 },
        },
        {
          id: `evt_g${index}_4`,
          type: "failed",
          occurredAt: at(0.4),
          data: {
            attempt: 2,
            remaining_attempts: 0,
            reason: "504 Gateway Timeout",
          },
        },
      ],
      status: "failed",
      attemptsMade: 2,
      response: "504 Gateway Timeout",
    },
    2: { events: [queued], status: "queued", attemptsMade: 0 },
    3: {
      events: [
        queued,
        { id: `evt_g${index}_1`, type: "canceled", occurredAt: at(0.1) },
      ],
      status: "cancelled",
      attemptsMade: 0,
    },
  };
  const detail = shapes[shape];

  return {
    id,
    url: `https://api.acme.io/hooks/${flow.key}`,
    method: "POST",
    headers: encryptedHeaders[index % encryptedHeaders.length],
    body: encryptedBodies[index % encryptedBodies.length],
    flow: { key: flow.key, rate: flow.rate, period: flow.period },
    retry: { attempts: 3, delay: 3000, strategy: "exponential" },
    delay: 0,
    createdAt: ago(minutesAgo),
    expiresAt: expiresIn(minutesAgo),
    status: detail.status,
    attemptsMade: detail.attemptsMade,
    response: detail.response,
    events: detail.events,
  };
}

const generatedMessages: SeedMessage[] = Array.from(
  { length: 60 },
  (_, index) => generatedMessage(index),
);

// 1 queued event, then 30 attempts, each a processing and a failed event: 61 events in total.
const historyEvents: MessageEvent[] = [
  {
    id: "evt_h_0",
    type: "queued",
    occurredAt: ago(4320),
    data: { queue_name: defaultQueueName },
  },
];
for (let attempt = 1; attempt <= 30; attempt++) {
  historyEvents.push({
    id: `evt_h_${attempt}p`,
    type: "processing",
    occurredAt: ago(4320 - (attempt * 2 - 1)),
    data: { attempt },
  });
  historyEvents.push({
    id: `evt_h_${attempt}f`,
    type: "failed",
    occurredAt: ago(4320 - attempt * 2),
    data: {
      attempt,
      remaining_attempts: 30 - attempt,
      reason: "502 Bad Gateway",
    },
  });
}
const historyMessage: SeedMessage = {
  id: "65f2d0000000000000000001",
  url: "https://api.acme.io/hooks/ledger",
  method: "POST",
  headers: encryptedHeaders[0],
  body: encryptedBodies[0],
  flow: null,
  retry: { attempts: 30, delay: 1000, strategy: "fixed" },
  delay: 0,
  createdAt: ago(4320),
  expiresAt: expiresIn(4320),
  status: "failed",
  attemptsMade: 30,
  response: "502 Bad Gateway",
  events: historyEvents,
};

const seedMessages: SeedMessage[] = [
  ...handwrittenMessages,
  ...generatedMessages,
  historyMessage,
];

export const initialMessages: StoredMessage[] = seedMessages.map(deriveMessage);

export const initialQueries = [
  "events.latest_type:failed",
  "flow.key:orders",
  "method:POST",
];

export function cloneMessages(
  messages: StoredMessage[] = initialMessages,
): StoredMessage[] {
  return structuredClone(messages);
}
