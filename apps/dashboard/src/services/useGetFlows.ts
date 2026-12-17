import { useCallback, useEffect, useState } from 'react';
import type { ServiceResponse } from '../types';
import { api, parseServiceResponse } from './config';

export function useGetFlows() {
    const [data, setData] = useState<string[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string>();

    const getFlows = useCallback(async (): Promise<ServiceResponse<string[]>> => {
        setLoading(true);
        setError(undefined);
        const response = await parseServiceResponse<string[]>(await api('flows', { method: 'GET' }));
        if (response.error) setError(response.error);
        if (response.data) setData(response.data);
        setLoading(false);
        return response;
    }, []);

    useEffect(() => { void getFlows(); }, [getFlows]);

    return { data, loading, error, getFlows };
}
