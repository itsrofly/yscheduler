import { useCallback, useEffect, useState } from 'react';
import type { ServiceResponse, Workspace } from '../types';
import { api, parseServiceResponse } from './config';

export function useGetWorkspace() {
    const [data, setData] = useState<Workspace>();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string>();

    const getWorkspace = useCallback(async (): Promise<ServiceResponse<Workspace>> => {
        setLoading(true);
        setError(undefined);
        const response = await parseServiceResponse<Workspace>(await api('workspace', { method: 'GET' }));
        if (response.error) setError(response.error);
        if (response.data) setData(response.data);
        setLoading(false);
        return response;
    }, []);

    useEffect(() => { void getWorkspace(); }, [getWorkspace]);

    return { data, loading, error, getWorkspace };
}
