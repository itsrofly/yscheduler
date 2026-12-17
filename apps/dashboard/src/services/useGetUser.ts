import { useCallback, useEffect, useState } from 'react';
import type { ServiceResponse, User } from '../types';
import { api, parseServiceResponse } from './config';

export function useGetUser() {
    const [data, setData] = useState<User>();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string>();

    const getUser = useCallback(async (): Promise<ServiceResponse<User>> => {
        setLoading(true);
        setError(undefined);
        const response = await parseServiceResponse<User>(await api('user', { method: 'GET' }));
        if (response.error) setError(response.error);
        if (response.data) setData(response.data);
        setLoading(false);
        return response;
    }, []);

    useEffect(() => { void getUser(); }, [getUser]);

    return { data, loading, error, getUser };
}
