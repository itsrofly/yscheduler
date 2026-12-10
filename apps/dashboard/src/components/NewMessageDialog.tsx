import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { FlowControl, RetryPolicy } from '../data';
import { Dropdown } from './Dropdown';

export type NewMessageDraft = {
    url: string;
    method: string;
    body?: string;
    flow: FlowControl | null;
    retry: RetryPolicy;
    delay: number;
};

const methods = ['POST', 'GET', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD'] as const;
const strategies = ['exponential', 'fixed'] as const;

export function NewMessageDialog({ onClose, onCreate }: { onClose: () => void; onCreate: (draft: NewMessageDraft) => void }) {
    const [url, setUrl] = useState('');
    const [method, setMethod] = useState<(typeof methods)[number]>('POST');
    const [body, setBody] = useState('');
    const [flowKey, setFlowKey] = useState('');
    const [rate, setRate] = useState('10');
    const [period, setPeriod] = useState('1000');
    const [attempts, setAttempts] = useState('3');
    const [retryDelay, setRetryDelay] = useState('5000');
    const [strategy, setStrategy] = useState<(typeof strategies)[number]>('exponential');
    const [delay, setDelay] = useState('0');
    const [error, setError] = useState('');

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (body.trim()) {
            try {
                JSON.parse(body);
            } catch {
                setError('Enter valid JSON for the body');
                return;
            }
        }
        if (['POST', 'PUT', 'PATCH'].includes(method) && !body.trim()) {
            setError('A JSON body is required for this method');
            return;
        }
        setError('');
        onCreate({
            url,
            method,
            body,
            flow: flowKey.trim() ? { key: flowKey.trim(), rate: Number(rate), period: Number(period) } : null,
            retry: { attempts: Number(attempts), delay: Number(retryDelay), strategy },
            delay: Number(delay),
        });
    };

    return <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-[var(--scrim)] p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="new-message-title" className="my-auto max-h-[calc(100vh-32px)] w-full max-w-[620px] overflow-y-auto rounded-md border border-[var(--line)] bg-[var(--panel)] p-5 text-[var(--text)] shadow-[0_20px_70px_var(--shadow-color)]">
            <header className="flex items-center justify-between border-b border-[var(--line)] pb-3"><div><p className="font-mono text-[9px] uppercase tracking-[1px] text-[var(--faint)]">Scheduler</p><h2 id="new-message-title" className="mt-1 font-display text-[18px] font-semibold">New message</h2></div><button type="button" title="Close dialog" className="grid h-8 w-8 place-items-center rounded text-[var(--muted)] hover:bg-[var(--hover)]" onClick={onClose}><X size={17} /></button></header>
            <form className="mt-4 grid gap-4" onSubmit={submit}>
                <div className="grid grid-cols-[1fr_116px] gap-3 max-[520px]:grid-cols-1"><label className="grid gap-1.5 text-[10px] text-[var(--muted)]">URL<input type="url" required value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://example.com/webhook" className="h-9 min-w-0 rounded border border-[var(--line)] bg-[var(--input)] px-2.5 text-[11px] text-[var(--text)] outline-none focus:border-[var(--accent)]" /></label><label className="grid gap-1.5 text-[10px] text-[var(--muted)]">Method<Dropdown label="HTTP method" value={method} options={methods.map((value) => ({ value, label: value }))} onChange={setMethod} className="h-9 w-full" /></label></div>
                <label className="grid gap-1.5 text-[10px] text-[var(--muted)]">Body (JSON)<textarea value={body} onChange={(event) => setBody(event.target.value)} rows={4} placeholder={'{\n  "event": "order.created"\n}'} className="resize-y rounded border border-[var(--line)] bg-[var(--input)] p-2.5 font-mono text-[10px] text-[var(--text)] outline-none focus:border-[var(--accent)]" /></label>
                <section className="grid gap-2 rounded border border-[var(--line)] bg-[var(--subtle)] p-3"><h3 className="text-[11px] font-semibold">Flow control</h3><div className="grid grid-cols-3 gap-2 max-[520px]:grid-cols-1"><label className="grid gap-1 text-[9px] text-[var(--muted)]">Key (optional)<input value={flowKey} onChange={(event) => setFlowKey(event.target.value)} placeholder="orders" className="h-8 rounded border border-[var(--line)] bg-[var(--input)] px-2 text-[10px] text-[var(--text)] outline-none focus:border-[var(--accent)]" /></label><label className="grid gap-1 text-[9px] text-[var(--muted)]">Rate<input type="number" min="1" value={rate} onChange={(event) => setRate(event.target.value)} disabled={!flowKey.trim()} className="h-8 rounded border border-[var(--line)] bg-[var(--input)] px-2 text-[10px] text-[var(--text)] outline-none disabled:border-softline disabled:bg-panel disabled:text-faint" /></label><label className="grid gap-1 text-[9px] text-[var(--muted)]">Period (ms)<input type="number" min="1" value={period} onChange={(event) => setPeriod(event.target.value)} disabled={!flowKey.trim()} className="h-8 rounded border border-[var(--line)] bg-[var(--input)] px-2 text-[10px] text-[var(--text)] outline-none disabled:border-softline disabled:bg-panel disabled:text-faint" /></label></div></section>
                <section className="grid gap-2 rounded border border-[var(--line)] bg-[var(--subtle)] p-3"><h3 className="text-[11px] font-semibold">Retry policy</h3><div className="grid grid-cols-4 gap-2 max-[520px]:grid-cols-2"><label className="grid gap-1 text-[9px] text-[var(--muted)]">Attempts<input type="number" min="1" value={attempts} onChange={(event) => setAttempts(event.target.value)} className="h-8 rounded border border-[var(--line)] bg-[var(--input)] px-2 text-[10px] text-[var(--text)] outline-none" /></label><label className="grid gap-1 text-[9px] text-[var(--muted)]">Retry delay (ms)<input type="number" min="0" value={retryDelay} onChange={(event) => setRetryDelay(event.target.value)} className="h-8 rounded border border-[var(--line)] bg-[var(--input)] px-2 text-[10px] text-[var(--text)] outline-none" /></label><label className="grid gap-1 text-[9px] text-[var(--muted)]">Strategy<Dropdown label="Retry strategy" value={strategy} options={strategies.map((value) => ({ value, label: value }))} onChange={setStrategy} className="h-8 w-full" /></label><label className="grid gap-1 text-[9px] text-[var(--muted)]">Delay (ms)<input type="number" min="0" value={delay} onChange={(event) => setDelay(event.target.value)} className="h-8 rounded border border-[var(--line)] bg-[var(--input)] px-2 text-[10px] text-[var(--text)] outline-none" /></label></div></section>
                {error && <p role="alert" className="text-[10px] text-[var(--danger)]">{error}</p>}
                <footer className="flex justify-end gap-2 border-t border-[var(--line)] pt-3"><button type="button" className="h-8 rounded border border-[var(--line)] px-3 text-[10px] text-[var(--muted)] hover:bg-[var(--hover)]" onClick={onClose}>Cancel</button><button type="submit" className="h-8 rounded bg-[var(--accent)] px-3 text-[10px] font-semibold text-[var(--inverse)] hover:bg-[var(--accent-hover)]">Queue message</button></footer>
            </form>
        </section>
    </div>;
}