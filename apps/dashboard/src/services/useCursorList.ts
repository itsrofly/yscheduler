import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE, type CursorPage, type ServiceResponse } from '../types';
import { api, parseServiceResponse, withQuery } from './config';

type QueryParams = Record<string, string | number | boolean | undefined>;

type ListState<T> = { scope: string | null; items: T[]; nextCursor: string | null; total: number };

const NO_ITEMS: never[] = [];

export type CursorListOptions<T> = {
    /** Path relative to API_BASE_URL, or null to make no request yet. */
    path: string | null;
    /** Filters. Changing their values reloads the list from the first page. */
    params?: QueryParams;
    /** Rows per request. Capped at MAX_PAGE_SIZE; never unbounded. */
    pageSize?: number;
    /** Identity of one item, used to drop duplicates across pages. Pass a stable function. */
    keyOf: (item: T) => string;
};

/**
 * Cursor pagination shared by every list service.
 *
 * - `reload` replaces the list with the first page for the current params (filters, sort, direction).
 *   Refresh is a reload too, so new rows appear in order.
 * - `loadMore` appends the next page using the opaque cursor from the previous one. Views call it
 *   lazily, when their end of list scrolls into view.
 * - `total` is the number of rows matching the filters, reported by the service on every page.
 *
 * The list is tagged with its scope (path plus filters). Rows from another scope are never shown,
 * and responses for superseded requests are ignored.
 */
export function useCursorList<T>({ path, params = {}, pageSize = DEFAULT_PAGE_SIZE, keyOf }: CursorListOptions<T>) {
    const limit = Math.min(Math.max(1, Math.floor(pageSize)), MAX_PAGE_SIZE);
    // Stable key so a new params object with the same values does not refetch.
    const paramsKey = JSON.stringify(params);
    const scope = path === null ? null : withQuery(path, JSON.parse(paramsKey) as QueryParams);

    const [state, setState] = useState<ListState<T>>({ scope: null, items: [], nextCursor: null, total: 0 });
    const [loading, setLoading] = useState(scope !== null);
    const [loadingMore, setLoadingMore] = useState(false);
    const [error, setError] = useState<string>();
    const latestRequest = useRef(0);

    const fetchPage = useCallback(
        async (cursor?: string) => {
            const query = { ...(JSON.parse(paramsKey) as QueryParams), limit, cursor };
            return parseServiceResponse<CursorPage<T>>(await api(withQuery(path ?? '', query), { method: 'GET' }));
        },
        [path, paramsKey, limit],
    );

    const reload = useCallback(async (): Promise<ServiceResponse<CursorPage<T>>> => {
        const request = ++latestRequest.current;
        if (scope === null) {
            setState({ scope: null, items: [], nextCursor: null, total: 0 });
            setLoading(false);
            return { data: { items: [], nextCursor: null, total: 0 } };
        }
        setLoading(true);
        setLoadingMore(false);
        setError(undefined);
        const response = await fetchPage();
        if (request === latestRequest.current) {
            if (response.error) setError(response.error);
            if (response.data) {
                const page = response.data;
                setState({ scope, items: page.items, nextCursor: page.nextCursor, total: page.total });
            }
            setLoading(false);
        }
        return response;
    }, [scope, fetchPage]);

    const cursor = state.scope === scope ? state.nextCursor : null;
    const loadMore = useCallback(async (): Promise<ServiceResponse<CursorPage<T>>> => {
        if (scope === null || !cursor) return { error: 'Nothing more to load', status: 200 };
        const request = ++latestRequest.current;
        setLoadingMore(true);
        setError(undefined);
        const response = await fetchPage(cursor);
        if (request === latestRequest.current) {
            if (response.error) setError(response.error);
            if (response.data) {
                const page = response.data;
                setState((previous) => {
                    if (previous.scope !== scope) return previous;
                    const seen = new Set(previous.items.map(keyOf));
                    return {
                        scope,
                        items: [...previous.items, ...page.items.filter((item) => !seen.has(keyOf(item)))],
                        nextCursor: page.nextCursor,
                        total: page.total,
                    };
                });
            }
            setLoadingMore(false);
        }
        return response;
    }, [scope, cursor, fetchPage, keyOf]);

    useEffect(() => {
        void reload();
    }, [reload]);

    const current = state.scope === scope;
    return {
        data: current ? state.items : NO_ITEMS,
        hasMore: current && state.nextCursor !== null,
        total: current ? state.total : 0,
        loading,
        loadingMore,
        error,
        reload,
        loadMore,
    };
}
