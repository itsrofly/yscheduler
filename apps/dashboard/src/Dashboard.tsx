import { useMemo, useState } from 'react';
import type { EncryptedBody, FlowControl, MessageEvent, MessageStatus, ScheduledMessage } from './data';
import { defaultQueueName, getLatestMessageStatus, getQueueName, initialMessages } from './data';
import { AuthPage, type AuthMode } from './components/AuthPage';
import { DashboardHeader } from './components/DashboardHeader';
import { FlowWorkspace } from './components/FlowWorkspace';
import { MessageFilters, initialQueries } from './components/MessageFilters';
import { MessageWorkspace } from './components/MessageWorkspace';
import { NewMessageDialog, type NewMessageDraft } from './components/NewMessageDialog';
import { OverviewHeader } from './components/OverviewHeader';
import { Toast, formatFlowName } from './components/shared';
import type { DateSort, Page, ViewMode } from './components/types';
import { matchesQueryExpression } from './query';

function Dashboard() {
    const [authenticated, setAuthenticated] = useState(true);
    const [authMode, setAuthMode] = useState<AuthMode>('login');
    const [messages, setMessages] = useState(initialMessages);
    const [selectedId, setSelectedId] = useState(initialMessages[0].id);
    const [page, setPage] = useState<Page>('messages');
    const [query, setQuery] = useState('');
    const [queryHistory, setQueryHistory] = useState(initialQueries);
    const [sortBy, setSortBy] = useState<DateSort>('created');
    const [sortNewest, setSortNewest] = useState(true);
    const [viewMode, setViewMode] = useState<ViewMode>('normal');
    const [selectedFlow, setSelectedFlow] = useState<string | null>(getQueueName(initialMessages[0]) ?? null);
    const [flowSearch, setFlowSearch] = useState('');
    const [flowStatus, setFlowStatus] = useState<MessageStatus | 'all'>('all');
    const [notice, setNotice] = useState('');
    const [showNewMessage, setShowNewMessage] = useState(false);
    const [lastUpdated, setLastUpdated] = useState(new Date().toISOString());
    const [periodEnd, setPeriodEnd] = useState(() => toDateTimeInputValue(new Date()));
    const [periodStart, setPeriodStart] = useState(() => {
        const start = new Date();
        start.setDate(start.getDate() - 29);
        start.setHours(0, 0, 0, 0);
        return toDateTimeInputValue(start);
    });

    const period = useMemo(() => {
        const start = new Date(periodStart);
        const end = new Date(periodEnd);
        const format = (date: Date) => new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(date);
        return { start, end, label: `${format(start)} – ${format(end)}` };
    }, [periodStart, periodEnd]);
    const periodMessages = useMemo(() => messages.filter((message) => {
        const created = new Date(message.createdAt).getTime();
        return created >= period.start.getTime() && created <= period.end.getTime();
    }), [messages, period]);
    const periodDays = Math.max(1, Math.ceil((new Date(periodEnd).getTime() - new Date(periodStart).getTime()) / 86_400_000));

    const counts = useMemo(() => periodMessages.reduce((total, message) => {
        total[getLatestMessageStatus(message)]++;
        return total;
    }, { queued: 0, processing: 0, completed: 0, failed: 0, cancelled: 0 } as Record<MessageStatus, number>), [periodMessages]);
    const flows = useMemo(() => Array.from(new Set(messages
        .filter((message) => message.flow !== null)
        .map(getQueueName)
        .filter((queueName): queueName is string => Boolean(queueName)))), [messages]);
    const activeFlow = selectedFlow ?? flows[0];
    const flowMessages = useMemo(() => activeFlow ? messages.filter((message) => message.flow !== null && getQueueName(message) === activeFlow) : [], [messages, activeFlow]);

    const visibleMessages = useMemo(() => {
        return messages
                .filter((message) => matchesQueryExpression(query, (term) => matchesMessageTerm(message, term)))
                .sort((a, b) => sortMessages(a, b, sortBy, sortNewest));
            }, [messages, query, sortBy, sortNewest]);

    const selected = visibleMessages.find((message) => message.id === selectedId)
        ?? visibleMessages[0]
        ?? messages.find((message) => message.id === selectedId);

    const flash = (message: string) => {
        setNotice(message);
        window.setTimeout(() => setNotice(''), 2600);
    };

    const refresh = () => {
        setLastUpdated(new Date().toISOString());
        flash('Refreshed');
    };

    const retryMessage = (id: string) => {
        setSelectedId(id);
        setMessages((current) => current.map((message) => {
            if (message.id !== id) return message;
            const event: MessageEvent = {
                id: `evt_${Date.now()}`,
                type: 'retry',
                occurredAt: new Date().toISOString(),
                data: { queue_name: getQueueName(message) ?? '' },
            };
            return { ...message, status: 'queued', attemptsMade: 0, events: [...message.events, event] };
        }));
        flash('Message added back to the queue');
    };

    const cancelMessage = (id: string) => {
        setSelectedId(id);
        setMessages((current) => current.map((message) => {
            if (message.id !== id) return message;
            return {
                ...message,
                status: 'cancelled',
                events: [...message.events, {
                    id: `evt_${Date.now()}`,
                    type: 'canceled' as const,
                    occurredAt: new Date().toISOString(),
                }],
            };
        }));
        flash('Queued message cancelled');
    };

    const runQuery = () => {
        const submitted = query.trim();
        if (submitted) {
            setQueryHistory((current) => [submitted, ...current.filter((item) => item !== submitted)].slice(0, 3));
            flash(`Showing messages for “${submitted}”`);
        }
    };

    const resetFilters = () => {
        setQuery('');
    };

    const createMessage = async (draft: NewMessageDraft) => {
        const body = draft.body ? await encryptBody(draft.body) : null;
        const createdAt = new Date().toISOString();
        const id = createMockId();
        const flow = draft.flow;
        const queueName = await hashFlow(draft.flow);
        const message: ScheduledMessage = {
            id,
            url: draft.url,
            method: draft.method,
            body,
            flow,
            retry: draft.retry,
            delay: draft.delay,
            createdAt,
            expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60_000).toISOString(),
            status: 'queued',
            attemptsMade: 0,
            events: [{ id: `evt_${Date.now()}`, type: 'queued', occurredAt: createdAt, data: { queue_name: queueName } }],
        };
        setMessages((current) => [message, ...current]);
        setSelectedId(id);
        setPage('messages');
        setQuery('');
        setLastUpdated(createdAt);
        setShowNewMessage(false);
        flash('Mock message queued');
    };

    if (!authenticated) return <AuthPage mode={authMode} setMode={setAuthMode} onSubmit={() => setAuthenticated(true)} />;

    return <div className="min-h-screen bg-[var(--canvas)] font-sans text-[var(--text)]">
        <DashboardHeader onNewMessage={() => setShowNewMessage(true)} onLogout={() => { setAuthMode('login'); setAuthenticated(false); }} onHome={() => setPage('messages')} />
        <main className="mx-auto min-h-screen w-full max-w-[1740px] px-6 pb-8 max-[620px]:px-3">
            <section className="mx-auto w-full pt-5">
                <OverviewHeader
                    page={page}
                    setPage={setPage}
                    counts={counts}
                    allCount={periodMessages.length}
                    periodDays={periodDays}
                    periodLabel={period.label}
                    periodStart={periodStart}
                    periodEnd={periodEnd}
                    setPeriodStart={setPeriodStart}
                    setPeriodEnd={setPeriodEnd}
                    onEventTypeClick={(eventType) => { setPage('messages'); const eventTypeQuery = eventType === 'all' ? '' : `events.type:${eventType === 'cancelled' ? 'canceled' : eventType} and `; setQuery(`${eventTypeQuery}events_at:${periodStart}..${periodEnd}`); }}
                />
                {page === 'messages' ? <>
                    <MessageFilters
                        query={query}
                        setQuery={setQuery}
                        queryHistory={queryHistory}
                        messages={messages}
                        onRunQuery={runQuery}
                        onReset={resetFilters}
                        onRefresh={refresh}
                    />
                    <MessageWorkspace
                        visibleMessages={visibleMessages}
                        messagesCount={messages.length}
                        selected={selected}
                        selectedId={selectedId}
                        onSelect={setSelectedId}
                        sortBy={sortBy}
                        setSortBy={setSortBy}
                        sortNewest={sortNewest}
                        toggleSort={() => setSortNewest(!sortNewest)}
                        flash={flash}
                        onRetry={retryMessage}
                        onCancel={cancelMessage}
                        viewMode={viewMode}
                        setViewMode={setViewMode}
                        updatedAt={lastUpdated}
                    />
                </> : <FlowWorkspace
                    messages={messages}
                    flows={flows}
                    activeFlow={activeFlow}
                    flowMessages={flowMessages}
                    selectedId={selectedId}
                    flowSearch={flowSearch}
                    setFlowSearch={setFlowSearch}
                    flowStatus={flowStatus}
                    setFlowStatus={setFlowStatus}
                    sortBy={sortBy}
                    setSortBy={setSortBy}
                    sortNewest={sortNewest}
                    toggleSort={() => setSortNewest(!sortNewest)}
                    onSelectFlow={setSelectedFlow}
                    onSelectMessage={(id) => { setSelectedId(id); setPage('messages'); }}
                    onRefresh={refresh}
                    updatedAt={lastUpdated}
                    flash={flash}
                />}
            </section>
        </main>
        {showNewMessage && <NewMessageDialog onClose={() => setShowNewMessage(false)} onCreate={(draft) => { void createMessage(draft); }} />}
        {notice && <Toast message={notice} onDismiss={() => setNotice('')} />}
    </div>;
}

function sortMessages(a: (typeof initialMessages)[number], b: (typeof initialMessages)[number], by: DateSort, newest: boolean) {
    const aTime = by === 'created' ? new Date(a.createdAt).getTime() : latestEventTime(a);
    const bTime = by === 'created' ? new Date(b.createdAt).getTime() : latestEventTime(b);
    return newest ? bTime - aTime : aTime - bTime;
}

function latestEventTime(message: (typeof initialMessages)[number]) {
    return message.events.reduce((latest, event) => Math.max(latest, new Date(event.occurredAt).getTime()), 0);
}

function matchesMessageTerm(message: ScheduledMessage, term: string) {
    const separator = term.indexOf(':');
    if (separator < 0) return `${message.id} ${getLatestMessageStatus(message)} ${JSON.stringify(message)}`.toLowerCase().includes(term.toLowerCase());
    const key = term.slice(0, separator).toLowerCase();
    const rawValue = term.slice(separator + 1);
    const value = rawValue.toLowerCase();
    if (!value) return false;
    if (/^body\.(ciphertext|nonce)(\.|$)/.test(key)) return false;
    if (key === 'status' && value === 'processing') return message.events.some((event) => event.type === 'processing');
    if (key === 'date') return matchDateRange(message, rawValue);
    if (['created_at', 'expires_at', 'events.occurred_at', 'events_at', 'event_at'].includes(key) && value.includes('..')) return matchDateRange(message, `${key}:${rawValue}`);
    return getFieldValues(message, key).some((item) => item !== null && typeof item !== 'object' && String(item).toLowerCase().includes(value));
}

function toDateTimeInputValue(date: Date) {
    const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
    return localDate.toISOString().slice(0, 16);
}

function getFieldValues(record: unknown, path: string): unknown[] {
    const aliases: Record<string, string> = {
        _id: 'id', created_at: 'createdAt', expires_at: 'expiresAt',
        'events.occurred_at': 'events.occurredAt', events_at: 'events.occurredAt', event_at: 'events.occurredAt', 'events.data.queue_name': 'events.data.queue_name',
    };
    const resolvedPath = aliases[path] ?? path;
    return resolvedPath.split('.').reduce<unknown[]>((values, segment) => values.flatMap((value) => {
        if (Array.isArray(value)) return value.flatMap((item) => getFieldValues(item, segment));
        if (value !== null && typeof value === 'object') {
            const source = value as Record<string, unknown>;
            if (segment in source) return [source[segment]];
            if (segment === 'occurredAt' && 'occurred_at' in source) return [source.occurred_at];
        }
        return [];
    }), [record]);
}

function matchDateRange(message: ScheduledMessage, expression: string) {
    const [path, range] = expression.includes(':') ? [expression.slice(0, expression.indexOf(':')), expression.slice(expression.indexOf(':') + 1)] : ['', expression];
    const separator = range.indexOf('..');
    if (separator < 0) return false;
    const startText = range.slice(0, separator);
    const endText = range.slice(separator + 2);
    const start = startText === '*' ? Number.NEGATIVE_INFINITY : new Date(startText.includes('T') ? startText : `${startText}T00:00:00`).getTime();
    const end = endText === '*' ? Number.POSITIVE_INFINITY : new Date(endText.includes('T') ? endText : `${endText}T23:59:59.999`).getTime();
    if (Number.isNaN(start) || Number.isNaN(end)) return false;
    return getFieldValues(message, path).some((value) => {
        const time = typeof value === 'string' || typeof value === 'number' ? new Date(value).getTime() : Number.NaN;
        return time >= start && time <= end;
    });
}

function createMockId() {
    return Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function hashFlow(flow: FlowControl | null): Promise<string> {
    if (!flow) return defaultQueueName;
    const bytes = new TextEncoder().encode(JSON.stringify(flow));
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function encryptBody(plaintext: string): Promise<EncryptedBody> {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']);
    const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(plaintext));
    return { ciphertext: Array.from(new Uint8Array(ciphertext)), nonce: Array.from(iv), version: 'v1' };
}

export default Dashboard;
