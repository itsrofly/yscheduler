import type { FlowSummary } from '../types';
import { useCursorList } from './useCursorList';

const flowKey = (flow: FlowSummary) => flow.queueName;

/** Cursor-paginated flow list, optionally filtered by a flow search expression. */
export function useGetFlows({ query, pageSize }: { query?: string; pageSize?: number } = {}) {
    const list = useCursorList<FlowSummary>({ path: 'flows', params: { query }, pageSize, keyOf: flowKey });
    return {
        data: list.data,
        hasMore: list.hasMore,
        total: list.total,
        loading: list.loading,
        loadingMore: list.loadingMore,
        error: list.error,
        getFlows: list.reload,
        loadMore: list.loadMore,
    };
}
