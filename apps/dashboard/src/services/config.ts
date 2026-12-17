import type { ServiceResponse } from '../types';

export type { ServiceResponse };

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';
export const USE_MOCK_TRANSPORT = import.meta.env.VITE_USE_MOCK_TRANSPORT !== 'false';

/** Dispatched on window when a signed-in request is rejected with 401, so the app can return to login. */
export const SESSION_EXPIRED_EVENT = 'yscheduler:session-expired';
// Auth routes and the session check report 401 as a normal outcome, not as an expired session.
const SESSION_CHECK_PATHS = ['user'];
const AUTH_PATH_PREFIX = 'auth/';

/**
 * Single transport entry point for every service.
 * `path` is relative to API_BASE_URL. With mock transport enabled the request is
 * routed to /mocks, otherwise it is sent over HTTP to the configured base URL.
 */
export async function api(path: string, init: RequestInit = {}): Promise<Response> {
    const normalizedPath = path.replace(/^\//, '');

    let response: Response;
    try {
        if (USE_MOCK_TRANSPORT) {
            const { mockFetch } = await import('../mocks/config');
            response = await mockFetch(normalizedPath, init);
        } else {
            const endpoint = `${API_BASE_URL.replace(/\/$/, '')}/${normalizedPath}`;
            response = await fetch(endpoint, { ...init, credentials: 'include' });
        }
    } catch {
        return new Response(JSON.stringify({ error: 'Unable to reach the API' }), {
            status: 503,
            headers: { 'Content-Type': 'application/json' },
        });
    }

    const isSessionRoute = normalizedPath.startsWith(AUTH_PATH_PREFIX) || SESSION_CHECK_PATHS.includes(normalizedPath);
    if (response.status === 401 && !isSessionRoute) window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    return response;
}

/** Appends the defined, non-empty params to `path` as a query string. */
export function withQuery(path: string, params: Record<string, string | number | boolean | undefined>): string {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== '') search.set(key, String(value));
    }
    const queryString = search.toString();
    return queryString ? `${path}?${queryString}` : path;
}

/**
 * Converts an HTTP response into a ServiceResponse.
 * Handles JSON bodies, empty bodies, plain-text errors (the Rust API returns
 * text/plain error messages), and malformed success bodies.
 */
export async function parseServiceResponse<T>(response: Response): Promise<ServiceResponse<T>> {
    const { status } = response;

    if (!response.ok) {
        return { error: await readErrorMessage(response), status };
    }

    if (status === 204) return { data: undefined, status };

    const text = await response.text();
    if (!text.trim()) return { data: undefined, status };

    try {
        return { data: JSON.parse(text) as T, status };
    } catch {
        return { error: 'Received an invalid response from the API', status };
    }
}

async function readErrorMessage(response: Response): Promise<string> {
    const fallback = `Request failed (${response.status})`;
    const text = await response.text().catch(() => '');
    if (!text.trim()) return fallback;

    try {
        const body = JSON.parse(text) as { error?: string; message?: string };
        return body.error ?? body.message ?? fallback;
    } catch {
        const isPlainText = response.headers.get('Content-Type')?.startsWith('text/plain');
        return isPlainText ? text.trim() : fallback;
    }
}
