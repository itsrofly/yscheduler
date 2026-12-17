export type ServiceResponse<T> = {
    data?: T;
    error?: string;
    status?: number;
};

/** Hard upper bound for any list page. Services reject larger limits. */
export const MAX_PAGE_SIZE = 100;
export const DEFAULT_PAGE_SIZE = 25;

/** One page of a cursor-paginated list. `nextCursor` is opaque; pass it back unchanged for the next page. */
export type CursorPage<T> = {
    items: T[];
    nextCursor: string | null;
    /** Rows matching the request's filters across all pages, not just this one. */
    total: number;
};
