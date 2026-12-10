import { Activity, Hexagon, LogOut, Plus } from 'lucide-react';

export function Brand({ onClick }: { onClick: () => void }) {
    return <button type="button" className="flex items-center gap-[10px] text-[var(--text)]" aria-label="YScheduler home" onClick={onClick}>
        <span className="relative grid h-7 w-7 shrink-0 place-items-center text-[var(--accent)]"><Hexagon size={20} strokeWidth={2.6} /><span className="absolute h-[5px] w-[5px] rounded-full bg-[var(--accent)]" /></span>
        <span className="font-display text-[15px] font-bold">Y<span className="font-medium text-[var(--muted)]">Scheduler</span></span>
    </button>;
}

export function DashboardHeader({ onNewMessage, onLogout, onHome }: { onNewMessage: () => void; onLogout: () => void; onHome: () => void }) {
    return <header className="flex min-h-[58px] items-center justify-between gap-4 border-b border-[var(--line)] bg-[var(--subtle)] px-6 max-[620px]:px-3">
        <Brand onClick={onHome} />
        <div className="flex items-center gap-2">
            <div role="status" aria-label="API health: healthy" className="flex h-8 items-center gap-2 rounded border border-[var(--line)] px-2.5 text-[10px] text-[var(--text-secondary)]"><span className="h-1.5 w-1.5 rounded-full bg-[var(--success)]" /><Activity size={13} /><span className="max-[480px]:hidden">Healthy</span></div>
            <button type="button" className="flex h-8 items-center gap-1.5 rounded border border-[var(--line)] px-2.5 text-[10px] text-[var(--text-secondary)] hover:bg-[var(--hover)]" onClick={onLogout}><LogOut size={14} /><span className="max-[480px]:hidden">Log out</span></button>
            <button type="button" className="flex h-8 items-center gap-1.5 rounded border border-[var(--accent)] bg-[var(--accent)] px-3 text-[10px] font-semibold text-[var(--inverse)] hover:bg-[var(--accent-hover)]" onClick={onNewMessage}><Plus size={14} /><span>New message</span></button>
        </div>
    </header>;
}