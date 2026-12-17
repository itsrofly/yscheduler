import { useCallback, useEffect, useRef, useState } from 'react';
import type { ApiTokenStatus, IssuedApiToken, ServiceResponse } from '../types';
import { api, parseServiceResponse } from './config';

/**
 * Service for the dashboard API token.
 *
 * The backend generates the token and returns it; the frontend never creates one. Generating and
 * regenerating need the session, which only exists after the administrator password was accepted.
 * The raw value lives in memory only while it is shown or copied, and is dropped on hide.
 */
export function useApiToken() {
    const [status, setStatus] = useState<ApiTokenStatus>();
    const [token, setToken] = useState<string>();
    const [revealed, setRevealed] = useState(false);
    const [copied, setCopied] = useState(false);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState<'generate' | 'reveal' | 'regenerate'>();
    const [error, setError] = useState<string>();
    // Guards against duplicate requests from re-renders and React StrictMode's double effects.
    const inFlight = useRef(false);

    const runExclusive = async <T,>(action: NonNullable<typeof busy>, work: () => Promise<T>): Promise<T | undefined> => {
        if (inFlight.current) return undefined;
        inFlight.current = true;
        setBusy(action);
        setError(undefined);
        try {
            return await work();
        } finally {
            inFlight.current = false;
            setBusy(undefined);
        }
    };

    const fetchStatus = useCallback(async (): Promise<ServiceResponse<ApiTokenStatus>> => {
        setLoading(true);
        const response = await parseServiceResponse<ApiTokenStatus>(await api('tokens/dashboard', { method: 'GET' }));
        if (response.error) setError(response.error);
        if (response.data) setStatus(response.data);
        setLoading(false);
        return response;
    }, []);

    // An issued token is recorded in status only. It is not shown or kept in memory: it starts hidden.
    const applyIssued = (issued: IssuedApiToken) => {
        setStatus({ kind: issued.kind, exists: true, masked: issued.masked, createdAt: issued.createdAt });
        setToken(undefined);
        setRevealed(false);
    };

    const issue = (path: string, action: 'generate' | 'regenerate') =>
        runExclusive(action, async () => {
            const result = await parseServiceResponse<IssuedApiToken>(await api(path, { method: 'POST' }));
            if (result.error) {
                setError(result.error);
                // 409 means a token was created elsewhere first; reflect the real state.
                if (result.status === 409) await fetchStatus();
                return result;
            }
            if (result.data) applyIssued(result.data);
            return result;
        });

    // Returns undefined when a request is already running.
    const generate = () => issue('tokens/dashboard', 'generate');
    const regenerate = () => issue('tokens/dashboard/regenerate', 'regenerate');

    const hide = () => {
        setRevealed(false);
        setToken(undefined);
    };

    const revealToken = async (): Promise<string | undefined> => {
        if (token) return token;
        const response = await runExclusive('reveal', async () =>
            parseServiceResponse<{ token: string }>(await api('tokens/dashboard/reveal', { method: 'POST' })),
        );
        if (!response) return undefined;
        if (response.error || !response.data) {
            setError(response.error ?? 'Unable to reveal the token');
            return undefined;
        }
        setToken(response.data.token);
        return response.data.token;
    };

    const reveal = async () => {
        if (revealed) {
            hide();
            return;
        }
        if (await revealToken()) setRevealed(true);
    };

    const copy = async () => {
        // Copying never changes visibility: a revealed token stays revealed and a hidden one stays hidden.
        const value = await revealToken();
        if (!value) return;
        try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
        } catch {
            setError('Clipboard is not available. Reveal the token and copy it manually.');
        }
    };

    // Status is loaded once per mount. Generation is never automatic: it only happens when the user asks.
    const initialized = useRef(false);
    useEffect(() => {
        if (initialized.current) return;
        initialized.current = true;
        void fetchStatus();
    }, [fetchStatus]);

    return {
        status,
        token,
        revealed,
        copied,
        loading,
        busy,
        error,
        retry: fetchStatus,
        generate,
        regenerate,
        reveal,
        hide,
        copy,
    };
}
