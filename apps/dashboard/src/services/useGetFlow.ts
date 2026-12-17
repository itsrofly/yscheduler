import { useCallback, useEffect, useRef, useState } from 'react';
import type { FlowSummary, ServiceResponse } from '../types';
import { api, parseServiceResponse } from './config';

/** Summary of one flow (counts and control settings), independent of any list page. */
export function useGetFlow(queueName: string | undefined) {
    const [state, setState] = useState<{ key?: string; data?: FlowSummary; error?: string }>({});
    const [loading, setLoading] = useState(false);
    const latestRequest = useRef(0);

    const getFlow = useCallback(async (): Promise<ServiceResponse<FlowSummary>> => {
        if (!queueName) return {};
        const request = ++latestRequest.current;
        setLoading(true);
        const response = await parseServiceResponse<FlowSummary>(await api(`flows/${encodeURIComponent(queueName)}`, { method: 'GET' }));
        if (request === latestRequest.current) {
            setState({ key: queueName, data: response.data, error: response.error });
            setLoading(false);
        }
        return response;
    }, [queueName]);

    useEffect(() => {
        void getFlow();
    }, [getFlow]);

    const current = state.key === queueName;
    return { data: current ? state.data : undefined, error: current ? state.error : undefined, loading, getFlow };
}
