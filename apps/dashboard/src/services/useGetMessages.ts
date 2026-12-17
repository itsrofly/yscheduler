import { useCallback, useEffect, useState } from 'react';
import type { ScheduledMessage, ServiceResponse } from '../types';
import { api, parseServiceResponse } from './config';

export function useGetMessages() {
    const [data, setData] = useState<ScheduledMessage[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string>();

    const getMessages = useCallback(async (): Promise<ServiceResponse<ScheduledMessage[]>> => {
        setLoading(true);
        setError(undefined);
        const response = await parseServiceResponse<ScheduledMessage[]>(await api('messages', { method: 'GET' }));
        if (response.error) setError(response.error);
        if (response.data) setData(response.data);
        setLoading(false);
        return response;
    }, []);

    useEffect(() => { void getMessages(); }, [getMessages]);

    return { data, loading, error, getMessages };
}
