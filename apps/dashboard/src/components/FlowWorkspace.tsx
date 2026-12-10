import { useMemo } from 'react';
import { Activity, ArrowDown, ArrowUp, ChevronRight, ListFilter, RefreshCw } from 'lucide-react';
import { getLatestMessageStatus, getQueueName, relativeTime, type MessageStatus, type ScheduledMessage } from '../data';
import { Empty, IconButton, MessageRow, formatFlowName } from './shared';
import { Dropdown } from './Dropdown';
import type { DateSort } from './types';
import { getActiveQueryToken, matchesQueryExpression, queryOperatorSuggestions, type QuerySuggestion } from '../query';
import { QueryInput } from './QueryInput';

type Props = {
    messages: ScheduledMessage[];
    flows: string[];
    activeFlow?: string;
    flowMessages: ScheduledMessage[];
    selectedId: string;
    flowSearch: string;
    setFlowSearch: (value: string) => void;
    flowStatus: MessageStatus | 'all';
    setFlowStatus: (value: MessageStatus | 'all') => void;
    sortBy: DateSort;
    setSortBy: (value: DateSort) => void;
    sortNewest: boolean;
    toggleSort: () => void;
    onSelectFlow: (queueName: string) => void;
    onSelectMessage: (id: string) => void;
    onRefresh: () => void;
    updatedAt: string;
    flash: (message: string) => void;
};

export function FlowWorkspace({ messages, flows, activeFlow, flowMessages, selectedId, flowSearch, setFlowSearch, flowStatus, setFlowStatus, sortBy, setSortBy, sortNewest, toggleSort, onSelectFlow, onSelectMessage, onRefresh, updatedAt, flash }: Props) {
    const orderedMessages = useMemo(() => flowMessages
        .filter((message) => flowStatus === 'all' || getLatestMessageStatus(message) === flowStatus)
        .sort((a, b) => compareMessages(a, b, sortBy, sortNewest)), [flowMessages, flowStatus, sortBy, sortNewest]);

    const flowKeys = Array.from(new Set(messages.map((message) => message.flow?.key).filter((value): value is string => Boolean(value))));
    const rates = Array.from(new Set(messages.map((message) => message.flow?.rate).filter((value): value is number => value !== undefined))).sort((a, b) => a - b);
    const periods = Array.from(new Set(messages.map((message) => message.flow?.period).filter((value): value is number => value !== undefined))).sort((a, b) => a - b);
    const activeToken = getActiveQueryToken(flowSearch);
    const flowSuggestions = activeToken
        ? [
            { label: 'FLOW SUGGESTIONS', suggestions: getFlowSuggestions(activeToken, flowKeys, rates, periods) },
            { label: 'OPERATORS', suggestions: queryOperatorSuggestions },
        ]
        : [
            { label: 'FIELDS', suggestions: [
                { value: 'key:', label: 'string', kind: 'field' as const },
                { value: 'rate:', label: 'number', kind: 'field' as const },
                { value: 'period:', label: 'number', kind: 'field' as const },
            ] },
            { label: 'OPERATORS', suggestions: queryOperatorSuggestions },
        ];

    return <div className="mt-[14px] animate-[enter_.42s_ease_both]">
        <section className="relative z-[4] mb-3 rounded-md border border-[var(--line)] bg-[var(--panel)] p-3 max-[620px]:p-[10px]">
            <div className="mb-[9px] flex items-center justify-between"><div className="flex items-center gap-[7px] text-[var(--text-secondary)]"><ListFilter size={15} className="text-[var(--muted)]" /><b className="text-[11px] font-semibold text-[var(--text)]">Filter flows</b></div><button type="button" className="px-0.5 py-1 text-[10px] text-[var(--muted)] hover:text-[var(--text)]" onClick={() => setFlowSearch('')}>Reset filters</button></div>
            <div className="flex items-stretch gap-2 max-[620px]:flex-wrap"><QueryInput query={flowSearch} onChange={setFlowSearch} placeholder="key:orders rate:10 period:1000" ariaLabel="Filter flows by key, rate, or period" groups={flowSuggestions} /><button type="button" className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded border border-[var(--line)] bg-[var(--raised)] text-[var(--muted)] hover:bg-[var(--hover)]" title="Refresh flows" onClick={onRefresh}><RefreshCw size={14} /></button></div>
        </section>
        <div className="grid h-[min(70vh,780px)] min-h-[505px] grid-rows-[minmax(0,1fr)] grid-cols-[minmax(250px,.8fr)_minmax(0,1.6fr)] overflow-hidden rounded-md border border-[var(--line)] bg-[var(--panel)] max-[1120px]:grid-cols-[minmax(220px,.72fr)_minmax(0,1.35fr)] max-[830px]:grid-cols-[minmax(205px,.8fr)_minmax(0,1.25fr)] max-[620px]:flex max-[620px]:h-auto max-[620px]:min-h-0 max-[620px]:flex-col">
        <section className="flex min-h-0 min-w-0 flex-col border-r border-line max-[620px]:border-r-0 max-[620px]:border-b"><div className="flex min-h-[61px] items-center justify-between border-b border-softline px-[13px] py-[11px]"><div><h2 className="flex items-center gap-[7px] font-display text-[13px] font-semibold">Flows<span className="grid h-[17px] min-w-[19px] place-items-center rounded border border-[var(--line)] px-1 font-mono text-[9px] font-normal leading-none text-[var(--muted)]">{flows.length}</span></h2><p className="mt-1 text-[9px] text-[var(--muted)]">Updated {relativeTime(updatedAt)}</p></div></div>
            <div className="min-h-0 flex-1 overflow-y-auto px-[6px] pb-2 max-[620px]:grid max-[620px]:grid-cols-2">{flows.filter((queueName) => {
                const flow = messages.find((message) => getQueueName(message) === queueName)?.flow;
                return matchesQueryExpression(flowSearch, (term) => matchesFlowTerm(term, queueName, flow));
            }).map((queueName) => <FlowRow key={queueName} queueName={queueName} messages={messages.filter((message) => message.flow !== null && getQueueName(message) === queueName)} active={activeFlow === queueName} onSelect={() => onSelectFlow(queueName)} />)}</div>
        </section>
        <section className="min-h-0 min-w-0 overflow-y-auto p-[17px] max-[620px]:min-h-[420px] max-[620px]:overflow-visible max-[620px]:px-3 max-[620px]:py-[14px]"><div className="flex items-start justify-between gap-[15px]"><div className="min-w-0"><span className="font-mono text-[9px] tracking-[1.05px] text-[var(--faint)]">FLOW</span><h2 className="mt-[5px] flex min-w-0 items-center gap-0 font-display text-[17px] font-semibold text-[var(--text)] max-[620px]:text-sm"><span className="shrink-0">{flowMessages[0]?.flow?.key}:</span><button type="button" className="max-w-[min(24rem,calc(100vw-12rem))] truncate text-left font-display text-inherit hover:text-accent" title="Copy flow hash" onClick={() => { if (activeFlow) { void navigator.clipboard?.writeText(activeFlow); flash('Copied flow hash'); } }}>{activeFlow}</button></h2></div></div>
            <div className="mt-[19px] grid grid-cols-4 gap-2 border-y border-softline py-3"><FlowStat label="Messages" value={flowMessages.length} /><FlowStat label="Queued" value={flowMessages.filter((message) => getLatestMessageStatus(message) === 'queued').length} tone="text-warning" /><FlowStat label="Completed" value={flowMessages.filter((message) => getLatestMessageStatus(message) === 'completed').length} tone="text-success" /><FlowStat label="Failed" value={flowMessages.filter((message) => getLatestMessageStatus(message) === 'failed').length} tone="text-danger" /></div>
            <div className="mt-3 grid grid-cols-3 gap-3 rounded border border-[var(--line)] bg-[var(--input)] px-3 py-2"><div><span className="block text-[9px] text-[var(--muted)]">Key</span><code className="font-mono text-[10px] text-[var(--string)]">{flowMessages[0]?.flow?.key}</code></div><div><span className="block text-[9px] text-[var(--muted)]">Rate</span><b className="text-[10px] text-[var(--text)]">{flowMessages[0]?.flow?.rate} messages</b></div><div><span className="block text-[9px] text-[var(--muted)]">Period</span><b className="text-[10px] text-[var(--text)]">{flowMessages[0]?.flow?.period} ms</b></div></div>
            <div className="my-[15px] mb-[5px] flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-[9px]"><h3 className="text-[11px] font-semibold text-[var(--text)]">Messages</h3><span className="text-[9px] text-[var(--muted)]">{sortNewest ? 'Newest first' : 'Oldest first'}</span></div><div className="flex flex-wrap gap-[3px]"><Dropdown label="Filter flow messages by status" value={flowStatus} options={[{ value: 'all', label: 'All status' }, { value: 'queued', label: 'Queued' }, { value: 'processing', label: 'Processing' }, { value: 'completed', label: 'Completed' }, { value: 'failed', label: 'Failed' }, { value: 'cancelled', label: 'Cancelled' }]} onChange={setFlowStatus} className="h-[27px] w-[96px]" align="right" /><Dropdown label="Sort flow messages by" value={sortBy} options={[{ value: 'created', label: 'Created' }, { value: 'event', label: 'Event date' }]} onChange={setSortBy} className="h-[27px] w-[86px]" align="right" /><IconButton compact title={sortNewest ? 'Newest first' : 'Oldest first'} onClick={toggleSort}>{sortNewest ? <ArrowDown size={15} /> : <ArrowUp size={15} />}</IconButton><IconButton compact title="Refresh flow messages" onClick={onRefresh}><RefreshCw size={14} /></IconButton></div></div>
            <div className="overflow-hidden rounded border border-softline">{orderedMessages.map((message) => <MessageRow key={message.id} message={message} active={selectedId === message.id} onClick={() => onSelectMessage(message.id)} />)}{orderedMessages.length === 0 && <Empty icon={<Activity size={22} />} title="No messages in this status" detail="Change the filter to see other messages in this flow." />}</div>
            <div className="mt-2 flex min-h-[37px] items-center justify-between border-t border-softline px-1 text-[9px] text-[var(--muted)]"><span>Showing {orderedMessages.length} of {flowMessages.length} messages</span></div>
        </section>
        </div>
    </div>;
}

function FlowRow({ queueName, messages, active, onSelect }: { queueName: string; messages: ScheduledMessage[]; active: boolean; onSelect: () => void }) {
    const queued = messages.filter((message) => getLatestMessageStatus(message) === 'queued').length;
    const failed = messages.filter((message) => getLatestMessageStatus(message) === 'failed').length;
    return <button className={`flex min-h-14 w-full items-center gap-[9px] rounded p-2 text-left hover:bg-[var(--hover)] max-[620px]:gap-1.5 max-[620px]:p-1.5 ${active ? 'bg-[var(--selected)]' : 'bg-transparent'}`} onClick={onSelect}><span className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-[5px] border border-[var(--line)] bg-[var(--raised)] text-[var(--accent)]"><Activity size={16} /></span><span className="grid min-w-0 flex-1 gap-1"><b className="overflow-hidden text-ellipsis whitespace-nowrap font-mono text-[9px] font-normal text-[var(--text)] max-[620px]:text-[8px]">{formatFlowName(messages[0]?.flow, queueName)}</b><small className="text-[9px] text-[var(--muted)]">{messages.length} messages · {queued} queued</small></span>{failed > 0 && <span className="rounded border border-[var(--danger)] px-[5px] py-[3px] font-mono text-[8px] text-[var(--danger)] max-[620px]:hidden">{failed} failed</span>}<ChevronRight size={15} className="shrink-0 text-[var(--muted)] max-[620px]:hidden" /></button>;
}

function FlowStat({ label, value, tone = 'text-[var(--text)]' }: { label: string; value: number; tone?: string }) {
    return <div className="grid gap-1 border-l border-[var(--line)] pl-[9px] first:border-l-0 first:pl-0 max-[620px]:pl-[6px]"><span className="text-[9px] text-[var(--muted)]">{label}</span><b className={`font-display text-[17px] font-semibold ${tone}`}>{value}</b></div>;
}

function compareMessages(a: ScheduledMessage, b: ScheduledMessage, by: DateSort, newest: boolean) {
    const latest = (message: ScheduledMessage) => message.events.reduce((value, event) => Math.max(value, new Date(event.occurredAt).getTime()), 0);
    const aTime = by === 'created' ? new Date(a.createdAt).getTime() : latest(a);
    const bTime = by === 'created' ? new Date(b.createdAt).getTime() : latest(b);
    return newest ? bTime - aTime : aTime - bTime;
}

function matchesFlowTerm(term: string, queueName: string, flow: ScheduledMessage['flow'] | undefined) {
    const separator = term.indexOf(':');
    if (separator < 0) return `${flow?.key ?? ''} ${queueName} ${flow?.rate ?? ''} ${flow?.period ?? ''}`.toLowerCase().includes(term.toLowerCase());
    const key = term.slice(0, separator).toLowerCase();
    const value = term.slice(separator + 1).toLowerCase();
    if (!value) return false;
    if (key === 'key' || key === 'flow.key') return (flow?.key ?? '').toLowerCase().includes(value);
    if (key === 'rate' || key === 'flow.rate') return String(flow?.rate ?? '').includes(value);
    if (key === 'period' || key === 'flow.period') return String(flow?.period ?? '').includes(value);
    return false;
}

function getFlowSuggestions(token: string, keys: string[], rates: number[], periods: number[]): QuerySuggestion[] {
    const separator = token.indexOf(':');
    const fields = [
        { name: 'key', aliases: ['flow.key'], values: keys.map((value) => ({ value, label: 'key' })) },
        { name: 'rate', aliases: ['flow.rate'], values: rates.map((value) => ({ value: String(value), label: 'rate' })) },
        { name: 'period', aliases: ['flow.period'], values: periods.map((value) => ({ value: String(value), label: 'period' })) },
    ];
    if (separator < 0) {
        return fields.filter((field) => field.name.includes(token.toLowerCase()) || field.aliases.some((alias) => alias.includes(token.toLowerCase())))
            .map((field) => ({ value: `${field.name}:`, label: field.name, kind: 'field' }));
    }
    const name = token.slice(0, separator).toLowerCase();
    const valuePrefix = token.slice(separator + 1).toLowerCase();
    const field = fields.find((candidate) => candidate.name === name || candidate.aliases.includes(name));
    return field?.values.filter((item) => item.value.toLowerCase().includes(valuePrefix))
        .map((item) => ({ value: `${name}:${item.value}`, label: item.label, kind: 'value' })) ?? [];
}