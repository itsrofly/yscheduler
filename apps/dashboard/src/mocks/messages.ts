import type { EncryptedBody, ScheduledMessage } from '../types';

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const expiresIn = (minutes: number) => new Date(Date.now() - minutes * 60_000 + 30 * 24 * 60 * 60_000).toISOString();

export const defaultQueueName = '37a8eec1ce19687d132fe29051dca629d164e2c4958ba141d5f4133a33f0688f';

const queueNames = {
    orders: 'bd41eacda88df3082b786be12649da37efa3c00cbb7137456dc6eec306b0d691',
    billing: '5dc29e688cc4cbef21de4d08bdcf190f45cde209cea5aa39e187fc9f6ef1a257',
    users: 'd04312719805f865611036551d7231f8a93b7d8ac47e4c4817d627467aef45',
};

const encryptedBodies: EncryptedBody[] = [
    { ciphertext: [171, 45, 98, 211, 16, 93, 204, 74, 62, 191, 8, 145], nonce: [28, 196, 74, 5, 226, 31, 88, 132, 9, 170, 61, 201], version: 'v1' },
    { ciphertext: [95, 220, 4, 187, 139, 54, 173, 21, 64, 227, 119, 8], nonce: [203, 47, 150, 12, 118, 49, 205, 87, 234, 93, 5, 166], version: 'v1' },
    { ciphertext: [236, 107, 30, 82, 9, 193, 244, 67, 151, 60, 211, 25], nonce: [61, 18, 220, 105, 173, 42, 87, 2, 146, 216, 73, 193], version: 'v1' },
    { ciphertext: [49, 177, 82, 14, 201, 88, 140, 3, 125, 232, 57, 164], nonce: [112, 33, 187, 64, 11, 219, 144, 79, 20, 198, 102, 241], version: 'v1' },
    { ciphertext: [142, 6, 249, 57, 113, 204, 39, 180, 95, 20, 163, 72], nonce: [229, 71, 16, 190, 53, 144, 7, 211, 82, 39, 168, 4], version: 'v1' },
    { ciphertext: [17, 214, 103, 189, 4, 152, 62, 235, 119, 34, 196, 81], nonce: [87, 236, 41, 154, 3, 187, 222, 65, 123, 95, 240], version: 'v1' },
];

export const initialMessages: ScheduledMessage[] = [
    { id: '65f1a0017f3a91c2a0000001', url: 'https://api.acme.io/hooks/orders', method: 'POST', headers: { 'Content-Type': ['application/json'], Authorization: ['Bearer mock-token'] }, flow: { key: 'orders', rate: 10, period: 1000 }, retry: { attempts: 5, delay: 5000, strategy: 'exponential' }, delay: 0, status: 'queued', createdAt: ago(2), expiresAt: expiresIn(2), attemptsMade: 0, body: encryptedBodies[0], events: [{ id: 'evt_1', type: 'queued', occurredAt: ago(2), data: { queue_name: queueNames.orders } }] },
    { id: '65f1a0022b8e4d10a0000002', url: 'https://hooks.stripe.com/billing', method: 'POST', headers: { 'Content-Type': ['application/json'], Accept: ['application/json'] }, flow: { key: 'billing', rate: 5, period: 1000 }, retry: { attempts: 3, delay: 3000, strategy: 'exponential' }, delay: 0, status: 'failed', createdAt: ago(8), expiresAt: expiresIn(8), attemptsMade: 3, response: '504 Gateway Timeout', body: encryptedBodies[1], events: [{ id: 'evt_2', type: 'queued', occurredAt: ago(8), data: { queue_name: queueNames.billing } }, { id: 'evt_3', type: 'processing', occurredAt: ago(7), data: { attempt: 1 } }, { id: 'evt_4', type: 'failed', occurredAt: ago(6), data: { attempt: 1, remaining_attempts: 2, reason: '504 Gateway Timeout' } }, { id: 'evt_5', type: 'processing', occurredAt: ago(4), data: { attempt: 2 } }, { id: 'evt_5b', type: 'failed', occurredAt: ago(3), data: { attempt: 2, remaining_attempts: 1, reason: '504 Gateway Timeout' } }, { id: 'evt_5c', type: 'processing', occurredAt: ago(2), data: { attempt: 3 } }, { id: 'evt_5d', type: 'failed', occurredAt: ago(1), data: { attempt: 3, remaining_attempts: 0, reason: '504 Gateway Timeout' } }] },
    { id: '65f1a00364cd0fa8a0000003', url: 'https://api.acme.io/hooks/users', method: 'PUT', headers: { 'Content-Type': ['application/json'], 'X-Request-ID': ['mock-request-003'] }, flow: { key: 'users', rate: 2, period: 5000 }, retry: { attempts: 5, delay: 5000, strategy: 'fixed' }, delay: 0, status: 'completed', createdAt: ago(16), expiresAt: expiresIn(16), attemptsMade: 1, response: '200 OK', body: encryptedBodies[2], events: [{ id: 'evt_6', type: 'queued', occurredAt: ago(16), data: { queue_name: queueNames.users } }, { id: 'evt_7', type: 'processing', occurredAt: ago(15.1), data: { attempt: 1 } }, { id: 'evt_7b', type: 'completed', occurredAt: ago(15), data: { attempts: 1, status: '200 OK', response: '{"received":true}' } }] },
    { id: '65f1a004a570c311a0000004', url: 'https://partner.example.com/events', method: 'POST', headers: { 'Content-Type': ['application/json'] }, flow: null, retry: { attempts: 4, delay: 2000, strategy: 'fixed' }, delay: 0, status: 'queued', createdAt: ago(24), expiresAt: expiresIn(24), attemptsMade: 1, body: encryptedBodies[3], events: [{ id: 'evt_8', type: 'queued', occurredAt: ago(24), data: { queue_name: defaultQueueName } }, { id: 'evt_9', type: 'processing', occurredAt: ago(19.1), data: { attempt: 1 } }, { id: 'evt_9b', type: 'failed', occurredAt: ago(19), data: { attempt: 1, remaining_attempts: 3, reason: 'Connection reset' } }] },
    { id: '65f1a005b1935e6fa0000005', url: 'https://hooks.stripe.com/billing', method: 'POST', headers: { 'Content-Type': ['application/json'], Authorization: ['Bearer mock-token'] }, flow: { key: 'billing', rate: 5, period: 1000 }, retry: { attempts: 3, delay: 3000, strategy: 'exponential' }, delay: 0, status: 'completed', createdAt: ago(39), expiresAt: expiresIn(39), attemptsMade: 1, response: '200 OK', body: encryptedBodies[4], events: [{ id: 'evt_10', type: 'queued', occurredAt: ago(39), data: { queue_name: queueNames.billing } }, { id: 'evt_11', type: 'processing', occurredAt: ago(38.1), data: { attempt: 1 } }, { id: 'evt_11b', type: 'completed', occurredAt: ago(38), data: { attempts: 1, status: '200 OK', response: '{"received":true}' } }] },
    { id: '65f1a006c81f029aa0000006', url: 'https://api.acme.io/hooks/orders', method: 'POST', headers: { 'Content-Type': ['application/json'], Accept: ['application/json', 'text/plain'] }, flow: { key: 'orders', rate: 10, period: 1000 }, retry: { attempts: 5, delay: 5000, strategy: 'exponential' }, delay: 0, status: 'queued', createdAt: ago(53), expiresAt: expiresIn(53), attemptsMade: 0, body: encryptedBodies[5], events: [{ id: 'evt_12', type: 'queued', occurredAt: ago(53), data: { queue_name: queueNames.orders } }] },
];

export const initialQueries = ['events.latest_type:failed', 'flow.key:orders', 'method:POST'];

export function cloneMessages(messages: ScheduledMessage[] = initialMessages): ScheduledMessage[] {
    return structuredClone(messages);
}
