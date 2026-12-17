import type { MessageEvent } from '../types';
import { useCursorList } from './useCursorList';

const eventKey = (event: MessageEvent) => event.id;

/**
 * Event history of one message, cursor-paginated. `newest` sets the direction (default newest first).
 * Pass `undefined` as the message id when none is selected; no request is made.
 * `refresh` reloads from the first page in the current direction.
 */
export function useGetMessageEvents(messageId: string | undefined, { newest = true }: { newest?: boolean } = {}) {
    const list = useCursorList<MessageEvent>({
        path: messageId ? `messages/${encodeURIComponent(messageId)}/events` : null,
        params: { newest },
        keyOf: eventKey,
    });
    return {
        events: list.data,
        hasMore: list.hasMore,
        total: list.total,
        loading: list.loading,
        loadingMore: list.loadingMore,
        error: list.error,
        refresh: list.reload,
        loadMore: list.loadMore,
    };
}
