import { useEffect, useState } from 'react';
import { DEFAULT_SUGGESTION_LIMIT, type ValueSuggestions } from '../types';
import { api, parseServiceResponse, withQuery } from './config';

/**
 * Distinct values for one field, for query autocomplete. A bounded lookup (no cursor): the service
 * returns at most DEFAULT_SUGGESTION_LIMIT values containing `prefix`. `field: null` makes no request.
 */
export function useGetSuggestions(scope: 'messages' | 'flows', field: string | null, prefix: string) {
    const key = field ? `${scope}|${field}|${prefix}` : '';
    const [result, setResult] = useState<{ key: string; values: string[] }>({ key: '', values: [] });

    useEffect(() => {
        if (!field) return;
        let cancelled = false;
        const path = withQuery(`${scope}/suggestions`, { field, prefix, limit: DEFAULT_SUGGESTION_LIMIT });
        void api(path, { method: 'GET' })
            .then((response) => parseServiceResponse<ValueSuggestions>(response))
            .then((response) => {
                if (!cancelled) setResult({ key, values: response.data?.values ?? [] });
            });
        return () => {
            cancelled = true;
        };
        // `key` already encodes scope, field and prefix.
    }, [key]);

    return { values: key && result.key === key ? result.values : [] };
}
