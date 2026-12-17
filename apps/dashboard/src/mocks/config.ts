import type { ScheduledMessage } from '../types';
import { getQueueName } from '../utils/message';
import { cloneMessages, defaultQueueName, initialMessages } from './messages';
import { mockUser } from './users';
import { mockWorkspace } from './workspaces';

let mockMessages = cloneMessages(initialMessages);

const delay = (ms = 180) => new Promise((resolve) => window.setTimeout(resolve, ms));

export async function mockFetch(path: string, init: RequestInit = {}): Promise<Response> {
    await delay();
    const method = (init.method ?? 'GET').toUpperCase();
    const url = new URL(path, window.location.origin).pathname.replace(/^\/?api\/v1\//, '');

    if (url === 'health' && method === 'GET') return new Response(null, { status: 200 });

    if (url === 'auth/login' && method === 'POST') {
        const body = JSON.parse(String(init.body ?? '{}')) as { email?: string; password?: string };
        if (!body.email?.includes('@') || (body.password?.length ?? 0) < 8) {
            return jsonResponse({ error: 'Invalid email or password' }, 400);
        }
        return jsonResponse({ ...mockUser, email: body.email });
    }
    if (url === 'auth/logout' && method === 'POST') return jsonResponse(null);
    if (url === 'user' && method === 'GET') return jsonResponse(mockUser);
    if (url === 'workspace' && method === 'GET') return jsonResponse(mockWorkspace);

    if (url === 'messages' && method === 'GET') return jsonResponse(cloneMessages(mockMessages));
    if (url === 'messages' && method === 'POST') {
        const draft = JSON.parse(String(init.body ?? '{}')) as { url: string; method: string; headers?: ScheduledMessage['headers']; body?: string; flow: ScheduledMessage['flow']; retry: ScheduledMessage['retry']; delay: number };
        if (!draft.url?.trim()) return jsonResponse({ error: 'URL is required' }, 400);
        const createdAt = new Date().toISOString();
        const queueName = draft.flow ? await hashFlow(draft.flow) : defaultQueueName;
        const message: ScheduledMessage = {
            id: generateId(), url: draft.url, method: draft.method,
            headers: draft.headers,
            body: draft.body ? await encryptBody(draft.body) : null,
            flow: draft.flow, retry: draft.retry, delay: draft.delay,
            createdAt, expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60_000).toISOString(),
            status: 'queued', attemptsMade: 0,
            events: [{ id: generateId(), type: 'queued', occurredAt: createdAt, data: { queue_name: queueName } }],
        };
        mockMessages = [message, ...mockMessages];
        return jsonResponse({ id: message.id }, 201);
    }

    const messageMatch = /^messages\/([^/]+)(?:\/([^/]+))?$/.exec(url);
    if (messageMatch) {
        const [, id, action] = messageMatch;
        const index = mockMessages.findIndex((message) => message.id === id);
        if (index < 0) return jsonResponse({ error: 'Message not found' }, 404);

        if (action === 'retry' && method === 'POST') {
            const message = mockMessages[index];
            const queueName = getQueueName(message) ?? '';
            mockMessages[index] = { ...message, status: 'queued', attemptsMade: 0, events: [...message.events, { id: generateId(), type: 'retry', occurredAt: new Date().toISOString(), data: { queue_name: queueName } }] };
            return jsonResponse(mockMessages[index]);
        }
        if (!action && method === 'DELETE') {
            const message = mockMessages[index];
            mockMessages[index] = { ...message, status: 'cancelled', events: [...message.events, { id: generateId(), type: 'canceled', occurredAt: new Date().toISOString() }] };
            return new Response(null, { status: 204 });
        }
        if (!action && method === 'GET') return jsonResponse(mockMessages[index]);
        if (!action && method === 'PATCH') {
            const payload = JSON.parse(String(init.body ?? '{}')) as Partial<ScheduledMessage>;
            mockMessages[index] = { ...mockMessages[index], ...payload, id: mockMessages[index].id };
            return jsonResponse(mockMessages[index]);
        }
    }

    if (url === 'flows' && method === 'GET') {
        const names = Array.from(new Set(mockMessages
            .filter((message) => message.flow !== null)
            .map(getQueueName)
            .filter((name): name is string => Boolean(name))));
        return jsonResponse(names);
    }

    return jsonResponse({ error: 'Endpoint not found' }, 404);
}

function jsonResponse(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function generateId() {
    return Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function hashFlow(flow: ScheduledMessage['flow']): Promise<string> {
    if (!flow) return defaultQueueName;
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(flow)));
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function encryptBody(plaintext: string) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']);
    const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(plaintext));
    return { ciphertext: Array.from(new Uint8Array(ciphertext)), nonce: Array.from(iv), version: 'v1' };
}
