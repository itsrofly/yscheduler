import { useState, type ReactNode } from "react";
import {
  Check,
  ChevronDown,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
} from "lucide-react";
import { useApiToken } from "../services/useApiToken";
import { fullTime } from "../utils/message";

/**
 * The API token, shown as a collapsible card on the home dashboard. The backend generates it when
 * the user asks; nothing is created just because the dashboard was opened.
 */
export function ApiTokenPanel() {
  return (
    <div className="grid animate-[enter_.4s_.08s_ease_both] gap-2">
      <ApiTokenCard />
    </div>
  );
}

function ApiTokenCard() {
  const [open, setOpen] = useState(false);
  const [confirmingRegenerate, setConfirmingRegenerate] = useState(false);
  const token = useApiToken();
  const exists = token.status?.exists ?? false;
  const busy = token.busy !== undefined;

  return (
    <section className="border-b border-softline">
      <button
        type="button"
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 py-2 text-left text-(--muted) hover:text-(--text)"
        onClick={() => {
          // Opening or closing the card always leaves the token hidden and any confirmation closed.
          token.hide();
          setConfirmingRegenerate(false);
          setOpen(!open);
        }}
      >
        <span className="flex min-w-0 items-center gap-2">
          <KeyRound size={13} />
          <span className="text-[11px]">API token</span>
        </span>
        <ChevronDown
          size={13}
          className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="grid gap-2.5 pt-1 pb-3">
          {token.error && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-(--danger)"
            >
              <span>{token.error}</span>
              {!token.status && (
                <SecondaryButton
                  onClick={() => void token.retry()}
                  disabled={busy}
                >
                  <RefreshCw size={13} />
                  Retry
                </SecondaryButton>
              )}
            </div>
          )}

          {token.loading && !token.status ? (
            <p className="text-[10px] text-(--muted)">Checking token status…</p>
          ) : !exists ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[10px] text-(--muted)">No token exists yet.</p>
              <PrimaryButton
                onClick={() => void token.generate()}
                disabled={busy}
              >
                {token.busy === "generate" ? "Generating…" : "Generate token"}
              </PrimaryButton>
            </div>
          ) : (
            <>
              <div className="flex min-w-0 items-center gap-2">
                <div className="relative min-w-0 flex-1">
                  <code className="block truncate rounded border border-(--line) bg-(--input) py-2 pr-9 pl-2.5 font-mono text-[11px] text-(--text)">
                    {token.revealed && token.token
                      ? token.token
                      : token.status?.masked}
                  </code>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void token.reveal()}
                    aria-label={token.revealed ? "Hide token" : "Show token"}
                    title={token.revealed ? "Hide token" : "Show token"}
                    className="absolute top-1/2 right-1.5 grid h-6 w-6 -translate-y-1/2 place-items-center rounded text-(--muted) hover:bg-(--hover) hover:text-(--text) disabled:opacity-60"
                  >
                    {token.revealed ? <EyeOff size={13} /> : <Eye size={13} />}
                  </button>
                </div>
                <SecondaryButton
                  onClick={() => void token.copy()}
                  disabled={busy}
                >
                  {token.copied ? <Check size={13} /> : <Copy size={13} />}
                  <span className="max-[480px]:hidden">
                    {token.copied ? "Copied" : "Copy"}
                  </span>
                </SecondaryButton>
                <SecondaryButton
                  onClick={() => setConfirmingRegenerate(true)}
                  disabled={busy || confirmingRegenerate}
                  aria-label="Regenerate token"
                  title="Regenerate token"
                >
                  <RefreshCw size={13} />
                </SecondaryButton>
              </div>

              {token.status?.createdAt && (
                <span className="text-[9px] text-(--faint)">
                  Created {fullTime(token.status.createdAt)}
                </span>
              )}

              {confirmingRegenerate && (
                <div className="grid gap-2.5 rounded border border-(--danger) p-3">
                  <p className="text-[10px] text-(--text)">
                    Regenerating replaces this token. The current value stops
                    working immediately, so any client still using it will be
                    rejected.
                  </p>
                  <div className="flex justify-end gap-2">
                    <SecondaryButton
                      onClick={() => setConfirmingRegenerate(false)}
                      disabled={busy}
                    >
                      Cancel
                    </SecondaryButton>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        const response = await token.regenerate();
                        if (response && !response.error)
                          setConfirmingRegenerate(false);
                      }}
                      className="flex h-8 items-center gap-1.5 rounded border border-(--danger) px-3 text-[10px] font-semibold text-(--danger) hover:bg-(--selected) disabled:opacity-60"
                    >
                      {token.busy === "regenerate"
                        ? "Regenerating…"
                        : "Regenerate token"}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}

function PrimaryButton({
  children,
  onClick,
  disabled,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex h-8 items-center gap-1.5 rounded border border-(--accent) bg-(--accent) px-3 text-[10px] font-semibold text-(--inverse) hover:bg-(--accent-hover) disabled:opacity-60"
    >
      {children}
    </button>
  );
}

function SecondaryButton({
  children,
  onClick,
  disabled,
  title,
  "aria-label": ariaLabel,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  title?: string;
  "aria-label"?: string;
}) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      title={title}
      disabled={disabled}
      onClick={onClick}
      className="flex h-8 shrink-0 items-center gap-1.5 rounded border border-(--line) px-2.5 text-[10px] text-(--text-secondary) hover:bg-(--hover) disabled:opacity-60"
    >
      {children}
    </button>
  );
}
