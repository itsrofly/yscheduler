import { useState, type ReactNode } from 'react';
import { Activity, ArrowDown, ArrowUp, Check, ChevronDown, CircleAlert, Clock3, Code2, Copy, Layers3, ListFilter, MoreHorizontal, RefreshCw, RotateCcw, Search, X } from 'lucide-react';
import { fullTime, getLatestMessageStatus, getQueueName, relativeTime, type MessageEvent, type MessageStatus, type ScheduledMessage } from '../data';
import { Dropdown } from './Dropdown';
import { ActionButton, Empty, IconButton, MessageRow, StatusPill } from './shared';
import type { DateSort, ViewMode } from './types';

type Props = {
    visibleMessages: ScheduledMessage[];
    messagesCount: number;
    selected?: ScheduledMessage;
    selectedId: string;
    onSelect: (id: string) => void;
    sortBy: DateSort;
    setSortBy: (sort: DateSort) => void;
    sortNewest: boolean;
    toggleSort: () => void;
    flash: (message: string) => void;
    onRetry: (id: string) => void;
    onCancel: (id: string) => void;
    viewMode: ViewMode;
    setViewMode: (mode: ViewMode) => void;
    updatedAt: string;
};

export function MessageWorkspace({ visibleMessages, messagesCount, selected, selectedId, onSelect, sortBy, setSortBy, sortNewest, toggleSort, flash, onRetry, onCancel, viewMode, setViewMode, updatedAt }: Props) {
    return <div className="grid h-[min(70vh,780px)] min-h-[505px] grid-rows-[minmax(0,1fr)] grid-cols-[minmax(255px,.76fr)_minmax(0,1.5fr)] animate-[enter_.45s_.11s_ease_both] overflow-hidden rounded-md border border-[var(--line)] bg-[var(--panel)] max-[1120px]:grid-cols-[minmax(220px,.72fr)_minmax(0,1.35fr)] max-[830px]:grid-cols-[minmax(210px,.8fr)_minmax(0,1.25fr)] max-[620px]:flex max-[620px]:h-auto max-[620px]:min-h-0 max-[620px]:flex-col">
        <section className="flex min-h-0 min-w-0 flex-col border-r border-line max-[620px]:border-r-0 max-[620px]:border-b">
            <div className="flex min-h-[61px] items-center justify-between border-b border-softline px-[13px] py-[11px]"><div><h2 className="flex items-center gap-[7px] font-display text-[13px] font-semibold">Messages<span className="grid h-[17px] min-w-[19px] place-items-center rounded border border-[var(--line)] px-1 font-mono text-[9px] font-normal leading-none text-[var(--muted)]">{visibleMessages.length}</span></h2><p className="mt-1 text-[9px] text-[var(--muted)]">Updated {relativeTime(updatedAt)}</p></div><div className="flex gap-[3px]"><Dropdown label="Sort messages by" value={sortBy} options={[{ value: 'created', label: 'Created' }, { value: 'event', label: 'Event date' }]} onChange={setSortBy} className="h-[27px] w-[94px]" /><IconButton compact title={sortNewest ? 'Newest first' : 'Oldest first'} onClick={toggleSort}>{sortNewest ? <ArrowDown size={15} /> : <ArrowUp size={15} />}</IconButton></div></div>
            <div className="min-h-0 flex-1 overflow-y-auto max-[620px]:grid max-[620px]:grid-cols-2">{visibleMessages.map((message) => <MessageRow key={message.id} message={message} active={message.id === selectedId} onClick={() => onSelect(message.id)} />)}{visibleMessages.length === 0 && <Empty icon={<Search size={22} />} title="No messages found" detail="Try changing your query or filters." />}</div>
            <div className="flex min-h-[37px] items-center justify-between border-t border-softline px-3 text-[9px] text-[var(--muted)]"><span>Showing {visibleMessages.length} of {messagesCount} messages</span><button className="flex items-center gap-1 text-[var(--accent)] hover:text-accent" onClick={() => flash('All mock messages are loaded')}>Load more<ChevronDown size={14} /></button></div>
        </section>
        <MessageDetail message={selected} flash={flash} onRetry={onRetry} onCancel={onCancel} viewMode={viewMode} setViewMode={setViewMode} />
    </div>;
}

function MessageDetail({ message, flash, onRetry, onCancel, viewMode, setViewMode }: { message?: ScheduledMessage; flash: (message: string) => void; onRetry: (id: string) => void; onCancel: (id: string) => void; viewMode: ViewMode; setViewMode: (mode: ViewMode) => void }) {
    return <section className="flex min-h-0 min-w-0 flex-col overflow-y-auto px-[17px] pt-[15px] max-[1120px]:px-3 max-[620px]:min-h-[500px] max-[620px]:overflow-visible max-[620px]:px-3">
        {message ? <>
            <div className="flex items-center justify-between gap-3"><div><span className="font-mono text-[9px] tracking-[1.05px] text-[var(--faint)]">MESSAGE DETAIL</span><h2 className="mt-[5px] flex items-center gap-[7px] font-mono text-[13px] font-medium text-[var(--text)] max-[620px]:text-[11px]">{message.id}<IconButton title="Copy message ID" onClick={() => { void navigator.clipboard?.writeText(message.id); flash('Message ID copied'); }}><Copy size={13} /></IconButton></h2></div><div className="flex items-center gap-1.5">{getLatestMessageStatus(message) === 'queued' ? <ActionButton tone="danger" onClick={() => onCancel(message.id)}><X size={14} />Cancel</ActionButton> : getLatestMessageStatus(message) !== 'completed' ? <ActionButton tone="retry" onClick={() => onRetry(message.id)}><RotateCcw size={14} />Retry</ActionButton> : null}</div></div>
            <div className="mt-[13px] flex flex-wrap items-center gap-[9px] text-[9px] text-[var(--muted)]"><StatusPill status={getLatestMessageStatus(message)} /><span className="h-3 w-px bg-[var(--line)]" /><span className="flex items-center gap-[5px]"><Clock3 size={13} />Created {fullTime(message.createdAt)}</span><span className="h-3 w-px bg-[var(--line)]" /><span className="font-mono text-[var(--muted)]">{message.method}</span></div>
            <div className="mt-[13px] flex min-w-0 items-center gap-[10px] rounded border border-[var(--line)] bg-[var(--input)] px-[10px] py-[9px]"><span className="shrink-0 font-mono text-[8px] tracking-[.6px] text-[var(--muted)]">ENDPOINT</span><code className="flex-1 overflow-hidden text-ellipsis whitespace-nowrap font-mono text-[9px] text-[var(--string)]">{message.url}</code><IconButton title="Copy endpoint" onClick={() => { void navigator.clipboard?.writeText(message.url); flash('Endpoint copied'); }}><Copy size={13} /></IconButton></div>
            <div className="mt-[9px] border-t border-softline pt-[13px]"><div className="flex items-center gap-[9px]"><h3 className="text-[11px] font-semibold text-[var(--text)]">Payload</h3><ViewSwitch mode={viewMode} setMode={setViewMode} /></div><PayloadView message={message} mode={viewMode} onCopy={flash} /></div>
            <div className="mt-[18px] flex min-h-0 flex-col"><div className="flex items-center gap-[9px]"><h3 className="text-[11px] font-semibold text-[var(--text)]">History</h3><span className="flex-1" /><IconButton compact title="Refresh event history" onClick={() => flash('Event history refreshed')}><RefreshCw size={14} /></IconButton></div>
                <EventHistory key={message.id} events={message.events} onCopy={flash} />
            </div>

        </> : <Empty icon={<Layers3 size={24} />} title="Select a message" detail="Choose a message to inspect its delivery history." />}
    </section>;
}

function EventHistory({ events, onCopy }: { events: MessageEvent[]; onCopy: (message: string) => void }) {
    const [expandedId, setExpandedId] = useState<string | null>(null);
    const orderedEvents = [...events].sort((a, b) => new Date(a.occurredAt).getTime() - new Date(b.occurredAt).getTime());

    return <div className="mt-[10px] ml-px">{orderedEvents.map((event, index) => <TimelineEvent
        key={event.id}
        event={event}
        last={index === orderedEvents.length - 1}
        expanded={expandedId === event.id}
        onToggle={() => setExpandedId((current) => current === event.id ? null : event.id)}
        onCopy={onCopy}
    />)}</div>;
}

    function TimelineEvent({ event, last, expanded, onToggle, onCopy }: { event: MessageEvent; last: boolean; expanded: boolean; onToggle: () => void; onCopy: (message: string) => void }) {
    const icons = { queued: <Clock3 size={13} />, processing: <Activity size={13} />, failed: <CircleAlert size={13} />, completed: <Check size={13} />, uncaught_failure: <CircleAlert size={13} />, retry: <RotateCcw size={13} />, canceled: <X size={13} /> };
    const colors: Record<MessageEvent['type'], string> = { queued: 'border-[var(--warning)] text-warning', processing: 'border-[var(--info)] text-[var(--info)]', failed: 'border-[var(--danger)] text-danger', completed: 'border-[var(--success)] text-success', uncaught_failure: 'border-[var(--danger)] text-danger', retry: 'border-[var(--info)] text-[var(--info)]', canceled: 'border-[var(--muted)] text-[var(--muted)]' };
    return <div className="flex min-h-[47px] gap-[10px]">
        <div className={`relative flex w-[18px] shrink-0 justify-center pt-3 after:absolute after:top-[29px] after:bottom-[-1px] after:left-2 after:w-px after:bg-[var(--line)] after:content-[""] ${last ? 'after:hidden' : ''}`}><span className={`z-[1] grid h-[17px] w-[17px] place-items-center rounded-full border bg-[var(--subtle)] text-[var(--muted)] ${colors[event.type]}`}>{icons[event.type]}</span></div>
        <div className="min-w-0 flex-1 border-b border-[var(--line)] pb-[7px]">
            <button type="button" className="flex min-h-[38px] w-full items-center justify-between gap-3 text-left hover:bg-[var(--hover)]" aria-expanded={expanded} onClick={onToggle}>
                <span className="min-w-0"><b className="block text-[10px] font-medium text-[var(--text)]">{eventTitle(event)}</b></span>
                <span className="flex shrink-0 items-center gap-2"><time className="font-mono text-[8px] text-[var(--muted)]" title={new Date(event.occurredAt).toLocaleString()}>{relativeTime(event.occurredAt)}</time><ChevronDown size={14} className={`text-[var(--muted)] transition-transform ${expanded ? 'rotate-180' : ''}`} /></span>
            </button>
            {expanded && <EventData event={event} onCopy={onCopy} />}
        </div>
    </div>;
}

function eventTitle(event: MessageEvent) {
    switch (event.type) {
        case 'queued': return 'Queued';
        case 'processing': return 'Processing';
        case 'failed': return 'Failed';
        case 'completed': return 'Completed';
        case 'uncaught_failure': return 'Uncaught failure';
        case 'retry': return 'Retry';
        case 'canceled': return 'Canceled';
    }
}

function EventData({ event, onCopy }: { event: MessageEvent; onCopy: (message: string) => void }) {
    switch (event.type) {
        case 'queued':
        case 'retry':
            return <EventDataPanel><EventDataRow label="queue_name" value={event.data.queue_name} onCopy={onCopy} /></EventDataPanel>;
        case 'processing':
            return <EventDataPanel><EventDataRow label="attempt" value={String(event.data.attempt)} onCopy={onCopy} /></EventDataPanel>;
        case 'failed':
            return <EventDataPanel>
                <EventDataRow label="attempt" value={String(event.data.attempt)} onCopy={onCopy} />
                <EventDataRow label="remaining_attempts" value={String(event.data.remaining_attempts)} onCopy={onCopy} />
                <EventDataRow label="reason" value={event.data.reason} onCopy={onCopy} />
            </EventDataPanel>;
        case 'completed':
            return <EventDataPanel><EventDataRow label="attempts" value={String(event.data.attempts)} onCopy={onCopy} /><EventDataRow label="status" value={event.data.status} onCopy={onCopy} /><EventDataRow label="response" value={event.data.response || '(empty response)'} onCopy={onCopy} multiline /></EventDataPanel>;
        case 'uncaught_failure':
            return <EventDataPanel><EventDataRow label="reason" value={event.data.reason} onCopy={onCopy} /></EventDataPanel>;
        case 'canceled':
            return <EventDataPanel><p className="text-[10px] text-[var(--muted)]">This event has no additional data.</p></EventDataPanel>;
    }
}

function EventDataPanel({ children }: { children: ReactNode }) {
    return <div className="mb-2 mt-1 rounded border border-[var(--line)] bg-[var(--input)] px-3 py-2">{children}</div>;
}

function EventDataRow({ label, value, onCopy, multiline = false }: { label: string; value: string; onCopy: (message: string) => void; multiline?: boolean }) {
    return <div className="grid grid-cols-[minmax(70px,.25fr)_minmax(0,1fr)] items-start gap-2 py-1"><span className="font-mono text-[9px] text-[var(--muted)]">{label}</span><div className="min-w-0 text-[10px] text-[var(--text)]"><button type="button" title={`Copy ${label}`} className={`block max-w-full cursor-pointer text-left font-mono text-[var(--text-secondary)] hover:text-[var(--text)] ${multiline ? 'whitespace-pre-wrap break-words' : 'truncate'}`} onClick={() => { void navigator.clipboard?.writeText(value); onCopy(`Copied ${label}`); }}>{value}</button></div></div>;
}

function ViewSwitch({ mode, setMode }: { mode: ViewMode; setMode: (mode: ViewMode) => void }) {
    const options: { value: ViewMode; label: string; icon: ReactNode }[] = [{ value: 'normal', label: 'Formatted view', icon: <ListFilter size={14} /> }, { value: 'json', label: 'JSON view', icon: <Code2 size={14} /> }];
    return <div className="ml-auto flex gap-0.5 rounded border border-[var(--line)] bg-[var(--input)] p-0.5" role="group" aria-label="Payload view mode">{options.map((option) => <button key={option.value} title={option.label} aria-label={option.label} className={`grid h-[21px] w-6 place-items-center rounded-[3px] ${mode === option.value ? 'bg-[var(--raised)] text-[var(--accent)]' : 'bg-transparent text-[var(--muted)] hover:text-[var(--text)]'}`} onClick={() => setMode(option.value)}>{option.icon}</button>)}</div>;
}

function PayloadView({ message, mode, onCopy }: { message: ScheduledMessage; mode: ViewMode; onCopy: (message: string) => void }) {
    const frame = 'mt-2 overflow-auto rounded border border-[var(--line)] bg-[var(--input)]';
    const documentJson = JSON.stringify({ _id: message.id, url: message.url, method: message.method, body: message.body, flow: message.flow, retry: message.retry, delay: message.delay, created_at: message.createdAt, expires_at: message.expiresAt }, null, 2);
    if (mode === 'json') return <div className={`${frame} relative max-h-[175px] group`}><PayloadCopyButton onCopy={onCopy} value={documentJson} /><pre className="p-[10px] font-mono text-[9px] leading-[1.55] text-[var(--text)]">{documentJson}</pre></div>;
    return <div className={`${frame} relative max-h-[175px] p-[9px] px-[10px] font-mono text-[9px] text-[var(--text)] group`}><PayloadCopyButton onCopy={onCopy} value={documentJson} />
        <PayloadLine name="_id"><CopyableValue field="_id" value={message.id} onCopy={onCopy} className="text-[var(--id)]">ObjectId('{message.id}')</CopyableValue></PayloadLine>
        <PayloadLine name="url"><CopyableValue field="url" value={message.url} onCopy={onCopy} className="text-[var(--string)]">&quot;{message.url}&quot;</CopyableValue></PayloadLine>
        <PayloadLine name="method"><CopyableValue field="method" value={message.method} onCopy={onCopy} className="text-[var(--string)]">&quot;{message.method}&quot;</CopyableValue></PayloadLine>
        <PayloadDetails name="body" value={message.body} onCopy={onCopy}>{message.body && Object.entries(message.body).map(([key, value]) => <PayloadLine key={key} name={key}><PayloadValue field={`body.${key}`} value={value} onCopy={onCopy} /></PayloadLine>)}</PayloadDetails>
        <PayloadDetails name="flow" value={message.flow} onCopy={onCopy}>{message.flow && Object.entries(message.flow).map(([key, value]) => <PayloadLine key={key} name={key}><PayloadValue field={`flow.${key}`} value={value} onCopy={onCopy} /></PayloadLine>)}</PayloadDetails>
        <details><summary className="flex min-h-5 cursor-pointer list-none items-center gap-[10px] [&::-webkit-details-marker]:hidden"><span className="w-[73px] shrink-0 text-[var(--muted)]">retry</span><span>Object (3)</span></summary><div className="ml-[91px]"><PayloadLine name="attempts"><CopyableValue field="retry.attempts" value={String(message.retry.attempts)} onCopy={onCopy}>Long('{message.retry.attempts}')</CopyableValue></PayloadLine><PayloadLine name="delay"><CopyableValue field="retry.delay" value={String(message.retry.delay)} onCopy={onCopy}>Long('{message.retry.delay}')</CopyableValue></PayloadLine><PayloadLine name="strategy"><CopyableValue field="retry.strategy" value={message.retry.strategy} onCopy={onCopy} className="text-[var(--string)]">&quot;{message.retry.strategy}&quot;</CopyableValue></PayloadLine></div></details>
        <PayloadLine name="delay"><CopyableValue field="delay" value={String(message.delay)} onCopy={onCopy}>Long('{message.delay}')</CopyableValue></PayloadLine>
        <PayloadLine name="created_at"><CopyableValue field="created_at" value={message.createdAt} onCopy={onCopy} className="overflow-hidden text-ellipsis whitespace-nowrap text-[var(--date)]">ISODate(&apos;{message.createdAt}&apos;)</CopyableValue></PayloadLine>
        <PayloadLine name="expires_at"><CopyableValue field="expires_at" value={message.expiresAt} onCopy={onCopy} className="overflow-hidden text-ellipsis whitespace-nowrap text-[var(--date)]">ISODate(&apos;{message.expiresAt}&apos;)</CopyableValue></PayloadLine>
    </div>;
}

function PayloadDetails({ name, value, onCopy, children }: { name: string; value: unknown; onCopy: (message: string) => void; children: ReactNode }) {
    if (value === null) return <PayloadLine name={name}><CopyableValue field={name} value="null" onCopy={onCopy}>null</CopyableValue></PayloadLine>;
    return <details><summary className="flex min-h-5 cursor-pointer list-none items-center gap-[10px] [&::-webkit-details-marker]:hidden"><span className="w-[73px] shrink-0 text-[var(--muted)]">{name}</span><span>Object ({Object.keys(value as object).length})</span></summary><div className="ml-[91px]">{children}</div></details>;
}

function CopyableValue({ field, value, onCopy, children, className = '' }: { field: string; value: string; onCopy: (message: string) => void; children: ReactNode; className?: string }) {
    return <button type="button" className={`cursor-pointer text-left hover:underline hover:decoration-dotted ${className}`} title={`Copy ${field}`} onClick={() => { void navigator.clipboard?.writeText(value); onCopy(`Copied ${field}`); }}>{children}</button>;
}

function PayloadValue({ field, value, onCopy }: { field: string; value: unknown; onCopy: (message: string) => void }) {
    if (value !== null && typeof value === 'object') {
        const entries = Object.entries(value);
        const label = Array.isArray(value) ? `Array (${value.length})` : `Object (${entries.length})`;
        return <details className="inline-block align-top"><summary className="cursor-pointer list-none text-[var(--text-secondary)] [&::-webkit-details-marker]:hidden">{label}</summary><div className="ml-2 border-l border-[var(--line)] pl-2">{entries.map(([key, nestedValue]) => <div key={key} className="py-0.5"><span className="text-[var(--muted)]">{Array.isArray(value) ? key : `${key}: `}</span><PayloadValue field={`${field}.${key}`} value={nestedValue} onCopy={onCopy} /></div>)}</div></details>;
    }
    const rawValue = typeof value === 'string' ? value : String(value);
    return <CopyableValue field={field} value={rawValue} onCopy={onCopy}>{JSON.stringify(value) ?? 'null'}</CopyableValue>;
}

function PayloadCopyButton({ value, onCopy }: { value: string; onCopy: (message: string) => void }) {
    return <button type="button" title="Copy payload" className="absolute right-2 top-2 z-10 grid h-7 w-7 translate-y-1 place-items-center rounded border border-[var(--line)] bg-[var(--raised)] text-[var(--muted)] opacity-0 shadow-sm transition group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100 hover:text-[var(--text)]" onClick={() => { void navigator.clipboard?.writeText(value); onCopy('Copied payload'); }}><Copy size={13} /></button>;
}

function PayloadLine({ name, children }: { name: string; children: ReactNode }) {
    return <div className="flex min-h-5 items-center gap-[10px]"><span className="w-[73px] shrink-0 text-[var(--muted)]">{name}</span>{children}</div>;
}
