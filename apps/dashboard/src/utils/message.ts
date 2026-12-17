import type { MessageEvent, MessageStatus, ScheduledMessage } from '../types';

export const getQueueName = (message: ScheduledMessage) => [...message.events].reverse()
    .find((event): event is Extract<MessageEvent, { type: 'queued' | 'retry' }> => event.type === 'queued' || event.type === 'retry')?.data.queue_name;

export function getLatestMessageStatus(message: ScheduledMessage): MessageStatus {
    const latestEvent = message.events.reduce<MessageEvent | undefined>((latest, event) => {
        if (!latest || new Date(event.occurredAt).getTime() > new Date(latest.occurredAt).getTime()) return event;
        return latest;
    }, undefined);
    if (!latestEvent) return message.status;
    switch (latestEvent.type) {
        case 'queued':
        case 'retry': return 'queued';
        case 'processing': return 'processing';
        case 'failed':
        case 'uncaught_failure': return 'failed';
        case 'completed': return 'completed';
        case 'canceled': return 'cancelled';
    }
}

export const relativeTime = (date: string) => {
    const seconds = Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 1000));
    if (seconds < 60) return `${seconds}s ago`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    return `${Math.floor(seconds / 3600)}h ago`;
};

export const fullTime = (date: string) => new Intl.DateTimeFormat('en', {
    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
}).format(new Date(date));
