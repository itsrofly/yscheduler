export type MessageStatus = 'queued' | 'processing' | 'completed' | 'failed' | 'cancelled';
export type EventKind = 'queued' | 'processing' | 'failed' | 'completed' | 'uncaught_failure' | 'retry' | 'canceled';

export type MessageEventBase = { id: string; occurredAt: string };

export type MessageEvent =
    | (MessageEventBase & { type: 'queued' | 'retry'; data: { queue_name: string } })
    | (MessageEventBase & { type: 'processing'; data: { attempt: number } })
    | (MessageEventBase & { type: 'failed'; data: { attempt: number; remaining_attempts: number; reason: string } })
    | (MessageEventBase & { type: 'completed'; data: { attempts: number; response: string; status: string } })
    | (MessageEventBase & { type: 'uncaught_failure'; data: { reason: string } })
    | (MessageEventBase & { type: 'canceled' });

export type FlowControl = { key: string; rate: number; period: number; concurrency?: number };
export type EncryptedBody = { ciphertext: number[]; nonce: number[]; version: string };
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
    headers?: Record<string, string[]>;
    body: EncryptedBody | null;
    flow: FlowControl | null;
    retry: RetryPolicy;
    delay: number;
    createdAt: string;
    expiresAt: string;
    status: MessageStatus;
    attemptsMade: number;
    response?: string;
    events: MessageEvent[];
};
