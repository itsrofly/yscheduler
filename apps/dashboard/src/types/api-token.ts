/**
 * Dashboard API token: used by the dashboard's own clients. Exactly one exists at a time.
 * The master key is not a dashboard token: it is set in the backend environment and is never
 * generated or shown in the dashboard.
 */
export type ApiTokenKind = 'dashboard';

export type ApiTokenStatus = {
    kind: ApiTokenKind;
    exists: boolean;
    /** Masked representation, for example `ys_dash_••••••••3f9c`. Present only when `exists`. */
    masked?: string;
    createdAt?: string;
};

/** Returned when a token is created or regenerated. `token` is the raw value. */
export type IssuedApiToken = ApiTokenStatus & { token: string };
