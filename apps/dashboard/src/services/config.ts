import type { ServiceResponse } from '../types';

export type { ServiceResponse };

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';
export const USE_MOCK_TRANSPORT = import.meta.env.VITE_USE_MOCK_TRANSPORT !== 'false';

export async function api(path: string, init: RequestInit = {}): Promise<Response> {
    const normalizedPath = path.replace(/^\//, '');
    const endpoint = `${API_BASE_URL.replace(/\/$/, '')}/${normalizedPath}`;

    try {
        if (USE_MOCK_TRANSPORT) {
            const { mockFetch } = await import('../mocks/config');
            return await mockFetch(endpoint, init);
        }

        return await fetch(endpoint, { ...init, credentials: 'include' });
    } catch {
        return new Response(JSON.stringify({ error: 'Unable to reach the API' }), {
            status: 503,
            headers: { 'Content-Type': 'application/json' },
        });
    }
}


export async function parseServiceResponse<T>(response: Response): Promise<ServiceResponse<T>> {
    if (!response.ok) {
        let message = `Request failed (${response.status})`;
        try {
            const body = await response.json() as { error?: string; message?: string };
            message = body.error ?? body.message ?? message;
        } catch {
            // Keep the HTTP status fallback when the response has no JSON body.
        }
        return { error: message };
    }

    if (response.status === 204) return { data: undefined };
    return { data: await response.json() as T };
}
