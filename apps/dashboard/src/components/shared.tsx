import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { getLatestMessageStatus, getQueueName, relativeTime, type MessageStatus, type ScheduledMessage } from '../data';

export function formatFlowName(flow: ScheduledMessage['flow'], queueName?: string) {
    if (!flow) return '';
    return `${flow.key}:${queueName ?? ''}`;
}

export function IconButton({ children, title, onClick, compact = false }: { children: ReactNode; title: string; onClick: () => void; compact?: boolean }) {
    return <button className={`grid shrink-0 place-items-center rounded-[5px] text-[var(--muted)] hover:border hover:border-line hover:bg-[var(--hover)] hover:text-[var(--text)] ${compact ? 'h-[27px] w-[27px]' : 'h-[30px] w-[30px]'}`} title={title} onClick={onClick}>{children}</button>;
}

export function MetricCard({ label, value, note, icon, tone, onClick }: { label: string; value: string | number; note: string; icon: ReactNode; tone: 'amber' | 'green' | 'red' | 'blue' | 'muted'; onClick?: () => void }) {
    const colors = {
        amber: ['text-warning bg-[var(--subtle)]', 'text-[var(--muted)]'],
        green: ['text-success bg-[var(--subtle)]', 'text-[var(--success)]'],
        red: ['text-danger bg-[var(--subtle)]', 'text-[var(--danger)]'],
        blue: ['text-info bg-[var(--subtle)]', 'text-[var(--info)]'],
        muted: ['text-[var(--muted)] bg-[var(--subtle)]', 'text-[var(--muted)]'],
    }[tone];
    return <button className="min-w-0 rounded-md border border-[var(--line)] bg-[var(--panel)] px-[14px] pt-[13px] pb-3 text-left transition hover:-translate-y-0.5 hover:border-[var(--accent)] max-[830px]:px-[10px] max-[620px]:px-[11px] max-[620px]:py-[10px]" onClick={onClick}><div className="flex items-center justify-between text-[11px] text-[var(--muted)]"><span>{label}</span><span className={`grid h-[27px] w-[27px] place-items-center rounded-[5px] ${colors[0]}`}>{icon}</span></div><div className="mt-[3px] font-display text-[25px] font-semibold leading-[1.25] text-[var(--text)] max-[620px]:text-[21px]">{value}</div><div className={`mt-0.5 text-[10px] max-[830px]:min-h-[25px] max-[620px]:min-h-0 max-[620px]:text-[9px] ${colors[1]}`}>{note}</div></button>;
}

export function DashboardTab({ selected, onClick, icon, label }: { selected: boolean; onClick: () => void; icon: ReactNode; label: string }) {
    return <button role="tab" aria-selected={selected} className={`relative flex items-center gap-[7px] px-[3px] pb-[10px] text-[11px] ${selected ? 'text-[var(--text)] after:absolute after:right-0 after:bottom-[-1px] after:left-0 after:h-0.5 after:bg-accent after:content-[""]' : 'text-[var(--muted)] hover:text-[var(--text)]'}`} onClick={onClick}>{icon}{label}</button>;
}

export function StatusDot({ status }: { status: MessageStatus }) {
    const colors: Record<MessageStatus, string> = { queued: 'bg-warning', processing: 'bg-info', completed: 'bg-success', failed: 'bg-danger', cancelled: 'bg-[var(--muted)]' };
    return <span className={`inline-block h-[7px] w-[7px] shrink-0 rounded-full ${colors[status]}`} />;
}

export function StatusPill({ status }: { status: MessageStatus }) {
    const colors: Record<MessageStatus, string> = { queued: 'text-[var(--warning)]', processing: 'text-[var(--info)]', completed: 'text-[var(--success)]', failed: 'text-[var(--danger)]', cancelled: 'text-[var(--muted)]' };
    return <span className={`inline-flex w-fit items-center gap-1.5 text-[9px] capitalize ${colors[status]}`}><StatusDot status={status} />{status}</span>;
}

export function MessageRow({ message, active, onClick }: { message: ScheduledMessage; active: boolean; onClick: () => void }) {
    return <button className={`block w-full border-b border-[var(--line)] px-[13px] pt-[11px] pb-[10px] text-left transition-colors hover:bg-[var(--hover)] max-[620px]:min-w-0 max-[620px]:border-r max-[620px]:border-[var(--line)] [&:nth-child(even)]:max-[620px]:border-r-0 ${active ? 'bg-[var(--selected)] shadow-[inset_2px_0_var(--accent)]' : 'bg-transparent'}`} onClick={onClick}>
        <div className="flex items-center justify-between"><StatusPill status={getLatestMessageStatus(message)} /><span className="font-mono text-[9px] text-[var(--muted)]">{relativeTime(message.createdAt)}</span></div>
        <div className="mt-[7px] overflow-hidden text-ellipsis whitespace-nowrap font-mono text-[10px] text-[var(--text)]">{message.url.replace(/^https:\/\//, '')}</div>
        <div className="mt-[7px] flex items-center gap-[7px]"><span className="rounded-[3px] border border-[var(--line)] px-1 py-0.5 font-mono text-[8px] text-[var(--success)]">{message.method}</span><span className="overflow-hidden text-ellipsis whitespace-nowrap font-mono text-[9px] text-[var(--muted)]">{formatFlowName(message.flow, getQueueName(message))}</span></div>
        <div className="mt-[6px] font-mono text-[8px] text-[var(--muted)]">{message.id}</div>
    </button>;
}

export function ActionButton({ tone, children, onClick }: { tone: 'danger' | 'retry'; children: ReactNode; onClick: () => void }) {
    const color = tone === 'danger' ? 'border-[var(--danger)] text-[var(--danger)] hover:bg-[var(--selected)]' : 'border-[var(--success)] text-[var(--success)] hover:bg-[var(--selected)]';
    return <button className={`flex h-7 items-center gap-1.5 rounded border bg-transparent px-2 text-[9px] ${color}`} onClick={onClick}>{children}</button>;
}

export function Empty({ icon, title, detail }: { icon: ReactNode; title: string; detail: string }) {
    return <div className="flex min-h-[165px] flex-col items-center justify-center gap-2 text-center text-[var(--muted)]"><span className="text-[var(--muted)]">{icon}</span><b className="text-[11px] font-medium text-[var(--text)]">{title}</b><span className="max-w-[230px] text-[10px] text-[var(--muted)]">{detail}</span></div>;
}

export function Toast({ message, onDismiss }: { message: string; onDismiss: () => void }) {
    return <div role="status" className="fixed right-[22px] bottom-5 z-50 flex max-w-[min(420px,calc(100vw-30px))] animate-[toast-in_.18s_ease-out_both] items-center gap-[9px] rounded border border-[var(--accent)] bg-[var(--raised)] px-3 py-[11px] text-[11px] text-[var(--text)] shadow-[0_12px_30px_var(--shadow-color)]"><Check size={15} className="text-accent" />{message}<button className="ml-[5px] grid h-5 w-5 place-items-center text-[var(--muted)]" onClick={onDismiss} title="Dismiss"><span aria-hidden="true">×</span></button></div>;
}