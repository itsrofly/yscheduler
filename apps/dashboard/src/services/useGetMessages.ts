import type { MessageListParams, ScheduledMessage } from '../types';
import { useCursorList } from './useCursorList';

export type MessagesParams = Omit<MessageListParams, 'cursor' | 'limit'> & {
    /** Rows per request. Capped at MAX_PAGE_SIZE; never unbounded. */
    pageSize?: number;
};

const messageKey = (message: ScheduledMessage) => message.id;

/**
 * Cursor-paginated message list. `getMessages` replaces the list with the first page for the
 * current params; `loadMore` appends the next page.
 */
export function useGetMessages({ pageSize, ...params }: MessagesParams = {}) {
    const list = useCursorList<ScheduledMessage>({ path: 'messages', params, pageSize, keyOf: messageKey });
    return {
        data: list.data,
        hasMore: list.hasMore,
        total: list.total,
        loading: list.loading,
        loadingMore: list.loadingMore,
        error: list.error,
        getMessages: list.reload,
        loadMore: list.loadMore,
    };
}
