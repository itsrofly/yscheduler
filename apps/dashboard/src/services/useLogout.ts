import { useCallback, useState } from 'react';
import type { ServiceResponse } from '../types';
import { api, parseServiceResponse } from './config';

export function useLogout() {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string>();

    const logout = useCallback(async (): Promise<ServiceResponse<null>> => {
        setLoading(true);
        setError(undefined);
        const response = await parseServiceResponse<null>(await api('auth/logout', { method: 'POST' }));
        if (response.error) setError(response.error);
        setLoading(false);
        return response;
    }, []);

    return { logout, loading, error };
}
