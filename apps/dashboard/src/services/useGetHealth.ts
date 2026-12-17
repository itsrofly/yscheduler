import { useCallback, useEffect, useState } from 'react';
import { api } from './config';

export type ApiHealthStatus = 'checking' | 'healthy' | 'unavailable';

export function useGetHealth() {
    const [status, setStatus] = useState<ApiHealthStatus>('checking');

    const checkHealth = useCallback(async (): Promise<ApiHealthStatus> => {
        setStatus('checking');
        try {
            const response = await api('health', { method: 'GET' });
            const nextStatus = response.ok ? 'healthy' : 'unavailable';
            setStatus(nextStatus);
            return nextStatus;
        } catch {
            setStatus('unavailable');
            return 'unavailable';
        }
    }, []);

    useEffect(() => { void checkHealth(); }, [checkHealth]);

    return { status, checkHealth };
}