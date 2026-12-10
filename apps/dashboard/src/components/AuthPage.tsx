import { useState, type FormEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import { Brand } from './DashboardHeader';

export type AuthMode = 'login' | 'signup';

export function AuthPage({ mode, setMode, onSubmit }: { mode: AuthMode; setMode: (mode: AuthMode) => void; onSubmit: () => void }) {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [error, setError] = useState('');

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (mode === 'signup' && password !== confirmPassword) {
            setError('Passwords do not match');
            return;
        }
        setError('');
        onSubmit();
    };

    return <main className="grid min-h-screen place-items-center bg-[var(--canvas)] px-4 py-10 text-[var(--text)]">
        <section className="w-full max-w-[390px]">
            <Brand onClick={() => setMode('login')} />
            <div className="mt-8 rounded-md border border-[var(--line)] bg-[var(--panel)] p-6 max-[480px]:p-5">
                <div className="mb-6 flex gap-5 border-b border-[var(--line)]">
                    {(['login', 'signup'] as const).map((option) => <button key={option} type="button" className={`relative pb-3 text-[12px] capitalize ${mode === option ? 'text-[var(--text)] after:absolute after:inset-x-0 after:bottom-[-1px] after:h-0.5 after:bg-[var(--accent)]' : 'text-[var(--muted)]'}`} onClick={() => { setError(''); setMode(option); }}>{option === 'login' ? 'Log in' : 'Sign up'}</button>)}
                </div>
                <h1 className="font-display text-[22px] font-semibold">{mode === 'login' ? 'Welcome back' : 'Create account'}</h1>
                <form className="mt-5 grid gap-4" onSubmit={submit}>
                    <label className="grid gap-1.5 text-[10px] text-[var(--muted)]">Email<input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="h-9 rounded border border-[var(--line)] bg-[var(--input)] px-2.5 text-[12px] text-[var(--text)] outline-none focus:border-[var(--accent)]" placeholder="you@example.com" /></label>
                    <label className="grid gap-1.5 text-[10px] text-[var(--muted)]">Password<input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} className="h-9 rounded border border-[var(--line)] bg-[var(--input)] px-2.5 text-[12px] text-[var(--text)] outline-none focus:border-[var(--accent)]" placeholder="At least 8 characters" /></label>
                    {mode === 'signup' && <label className="grid gap-1.5 text-[10px] text-[var(--muted)]">Confirm password<input type="password" autoComplete="new-password" required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="h-9 rounded border border-[var(--line)] bg-[var(--input)] px-2.5 text-[12px] text-[var(--text)] outline-none focus:border-[var(--accent)]" /></label>}
                    {error && <p role="alert" className="text-[10px] text-[var(--danger)]">{error}</p>}
                    <button className="mt-1 flex h-9 items-center justify-center gap-2 rounded bg-[var(--accent)] text-[11px] font-semibold text-[var(--inverse)] hover:bg-[var(--accent-hover)]">{mode === 'login' ? 'Log in' : 'Create account'}<ArrowRight size={14} /></button>
                </form>
            </div>
        </section>
    </main>;
}