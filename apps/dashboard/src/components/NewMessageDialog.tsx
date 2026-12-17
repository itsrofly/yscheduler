import { useState, type FormEvent } from "react";
import { ChevronDown, Plus, Trash2, X } from "lucide-react";
import type { CreateMessageRequest } from "../types";
import { Dropdown } from "./Dropdown";

export type NewMessageDraft = CreateMessageRequest;

const methods = [
  "POST",
  "GET",
  "PUT",
  "PATCH",
  "DELETE",
  "OPTIONS",
  "HEAD",
] as const;
const strategies = ["exponential", "fixed"] as const;
const commonHeaders = [
  "Authorization",
  "Content-Type",
  "Accept",
  "User-Agent",
  "X-API-Key",
  "X-Request-ID",
];

export function NewMessageDialog({
  onClose,
  onCreate,
  loading,
  serviceError,
}: {
  onClose: () => void;
  onCreate: (draft: NewMessageDraft) => void;
  loading: boolean;
  serviceError?: string;
}) {
  const [url, setUrl] = useState("");
  const [method, setMethod] = useState<(typeof methods)[number]>("POST");
  const [body, setBody] = useState("");
  const [headers, setHeaders] = useState<{ key: string; value: string }[]>([
    { key: "Content-Type", value: "application/json" },
  ]);
  const [flowKey, setFlowKey] = useState("");
  const [rate, setRate] = useState("10");
  const [period, setPeriod] = useState("1000");
  const [concurrency, setConcurrency] = useState("");
  const [attempts, setAttempts] = useState("3");
  const [retryDelay, setRetryDelay] = useState("5000");
  const [strategy, setStrategy] =
    useState<(typeof strategies)[number]>("exponential");
  const [delay, setDelay] = useState("0");
  const [error, setError] = useState("");

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    const requestHeaders = headers.reduce<Record<string, string[]>>(
      (result, header) => {
        const key = header.key.trim();
        const values = header.value
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean);
        if (key && values.length) {
          result[key] = [...(result[key] ?? []), ...values];
        }
        return result;
      },
      {},
    );
    onCreate({
      url,
      method,
      body: body || undefined,
      headers: Object.keys(requestHeaders).length ? requestHeaders : undefined,
      flow: flowKey.trim()
        ? {
            key: flowKey.trim(),
            rate: Number(rate),
            period: Number(period),
            concurrency: concurrency === "" ? undefined : Number(concurrency),
          }
        : null,
      retry: {
        attempts: Number(attempts),
        delay: Number(retryDelay),
        strategy,
      },
      delay: Number(delay),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-(--scrim) p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-message-title"
        className="my-auto max-h-[calc(100vh-32px)] w-full max-w-155 overflow-y-auto rounded-md border border-(--line) bg-(--panel) p-5 text-(--text) shadow-[0_20px_70px_var(--shadow-color)]"
      >
        <header className="flex items-center justify-between border-b border-(--line) pb-3">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[1px] text-(--faint)">
              Scheduler
            </p>
            <h2
              id="new-message-title"
              className="mt-1 font-display text-[18px] font-semibold"
            >
              New message
            </h2>
          </div>
          <button
            type="button"
            title="Close dialog"
            disabled={loading}
            className="grid h-8 w-8 place-items-center rounded text-(--muted) hover:bg-(--hover)"
            onClick={onClose}
          >
            <X size={17} />
          </button>
        </header>
        <form className="mt-4 grid gap-4" onSubmit={submit}>
          <div className="grid grid-cols-[1fr_100px_100px] gap-3 max-[520px]:grid-cols-1">
            <label className="grid gap-1.5 text-[10px] text-(--muted)">
              URL
              <input
                type="url"
                required
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="https://example.com/webhook"
                className="h-9 min-w-0 rounded border border-(--line) bg-(--input) px-2.5 text-[11px] text-(--text) outline-none focus:border-(--accent)"
              />
            </label>
            <label className="grid gap-1.5 text-[10px] text-(--muted)">
              Method
              <Dropdown
                label="HTTP method"
                value={method}
                options={methods.map((value) => ({ value, label: value }))}
                onChange={setMethod}
                className="h-9 w-full"
              />
            </label>
            <label className="grid gap-1.5 text-[10px] text-(--muted)">
              Delay (ms)
              <input
                type="number"
                min="0"
                value={delay}
                onChange={(event) => setDelay(event.target.value)}
                className="h-9 w-full rounded border border-(--line) bg-(--input) px-2 text-[10px] text-(--text) outline-none focus:border-(--accent)"
              />
            </label>
          </div>
          <label className="grid gap-1.5 text-[10px] text-(--muted)">
            Body
            <textarea
              value={body}
              onChange={(event) => setBody(event.target.value)}
              rows={4}
              placeholder="Any text, JSON, XML..."
              className="resize-y rounded border border-(--line) bg-(--input) p-2.5 font-mono text-[10px] text-(--text) outline-none focus:border-(--accent)"
            />
          </label>
          <section className="grid gap-2 rounded border border-(--line) bg-(--subtle) p-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-[11px] font-semibold">Headers</h3>
                <p className="text-[9px] text-(--faint)">
                  Separate multiple values with commas
                </p>
              </div>
              <button
                type="button"
                title="Add header"
                aria-label="Add header"
                className="grid h-7 w-7 place-items-center rounded text-(--muted) hover:bg-(--hover)"
                onClick={() =>
                  setHeaders((current) => [...current, { key: "", value: "" }])
                }
              >
                <Plus size={15} />
              </button>
            </div>
            {headers.length === 0 ? (
              <p className="text-[9px] text-(--faint)">No headers</p>
            ) : (
              <div className="grid gap-2">
                {headers.map((header, index) => (
                  <div
                    key={index}
                    className="grid grid-cols-[1fr_1.4fr_28px] gap-2"
                  >
                    <input
                      aria-label={`Header name ${index + 1}`}
                      list="common-message-headers"
                      value={header.key}
                      onChange={(event) =>
                        setHeaders((current) =>
                          current.map((item, itemIndex) =>
                            itemIndex === index
                              ? { ...item, key: event.target.value }
                              : item,
                          ),
                        )
                      }
                      placeholder="Authorization"
                      className="h-8 min-w-0 rounded border border-(--line) bg-(--input) px-2 text-[10px] text-(--text) outline-none focus:border-(--accent)"
                    />
                    <input
                      aria-label={`Header values ${index + 1}, comma-separated`}
                      value={header.value}
                      onChange={(event) =>
                        setHeaders((current) =>
                          current.map((item, itemIndex) =>
                            itemIndex === index
                              ? { ...item, value: event.target.value }
                              : item,
                          ),
                        )
                      }
                      placeholder="value 1, value 2"
                      title="Separate multiple values with commas"
                      className="h-8 min-w-0 rounded border border-(--line) bg-(--input) px-2 text-[10px] text-(--text) outline-none focus:border-(--accent)"
                    />
                    <button
                      type="button"
                      title="Remove header"
                      aria-label={`Remove header ${index + 1}`}
                      className="grid h-8 w-7 place-items-center rounded text-(--muted) hover:bg-(--hover)"
                      onClick={() =>
                        setHeaders((current) =>
                          current.filter((_, itemIndex) => itemIndex !== index),
                        )
                      }
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <datalist id="common-message-headers">
              {commonHeaders.map((header) => (
                <option key={header} value={header} />
              ))}
            </datalist>
          </section>
          <details className="group border-t border-(--line) pt-3">
            <summary className="flex cursor-pointer list-none items-center justify-between text-[11px] font-semibold [&::-webkit-details-marker]:hidden">
              <span>Flow control</span>
              <ChevronDown
                size={14}
                className="text-(--muted) transition-transform group-open:rotate-180"
              />
            </summary>
            <div className="mt-3 grid grid-cols-4 gap-2 max-[520px]:grid-cols-2">
              <label className="grid gap-1 text-[9px] text-(--muted)">
                Key (optional)
                <input
                  value={flowKey}
                  onChange={(event) => setFlowKey(event.target.value)}
                  placeholder="orders"
                  className="h-8 rounded border border-(--line) bg-(--input) px-2 text-[10px] text-(--text) outline-none focus:border-(--accent)"
                />
              </label>
              <label className="grid gap-1 text-[9px] text-(--muted)">
                Rate
                <input
                  type="number"
                  min="1"
                  value={rate}
                  onChange={(event) => setRate(event.target.value)}
                  disabled={!flowKey.trim()}
                  className="h-8 rounded border border-(--line) bg-(--input) px-2 text-[10px] text-(--text) outline-none disabled:border-softline disabled:bg-panel disabled:text-faint"
                />
              </label>
              <label className="grid gap-1 text-[9px] text-(--muted)">
                Period (ms)
                <input
                  type="number"
                  min="1"
                  value={period}
                  onChange={(event) => setPeriod(event.target.value)}
                  disabled={!flowKey.trim()}
                  className="h-8 rounded border border-(--line) bg-(--input) px-2 text-[10px] text-(--text) outline-none disabled:border-softline disabled:bg-panel disabled:text-faint"
                />
              </label>
              <label className="grid gap-1 text-[9px] text-(--muted)">
                Concurrency (optional)
                <input
                  type="number"
                  min="0"
                  value={concurrency}
                  onChange={(event) => setConcurrency(event.target.value)}
                  disabled={!flowKey.trim()}
                  placeholder="Unlimited"
                  className="h-8 rounded border border-(--line) bg-(--input) px-2 text-[10px] text-(--text) outline-none disabled:border-softline disabled:bg-panel disabled:text-faint"
                />
              </label>
            </div>
          </details>
          <details className="group border-t border-(--line) pt-3">
            <summary className="flex cursor-pointer list-none items-center justify-between text-[11px] font-semibold [&::-webkit-details-marker]:hidden">
              <span>Retry policy</span>
              <ChevronDown
                size={14}
                className="text-(--muted) transition-transform group-open:rotate-180"
              />
            </summary>
            <div className="mt-3 grid grid-cols-3 gap-2 max-[520px]:grid-cols-2">
              <label className="grid gap-1 text-[9px] text-(--muted)">
                Attempts
                <input
                  type="number"
                  min="1"
                  value={attempts}
                  onChange={(event) => setAttempts(event.target.value)}
                  className="h-8 rounded border border-(--line) bg-(--input) px-2 text-[10px] text-(--text) outline-none"
                />
              </label>
              <label className="grid gap-1 text-[9px] text-(--muted)">
                Retry delay (ms)
                <input
                  type="number"
                  min="0"
                  value={retryDelay}
                  onChange={(event) => setRetryDelay(event.target.value)}
                  className="h-8 rounded border border-(--line) bg-(--input) px-2 text-[10px] text-(--text) outline-none"
                />
              </label>
              <label className="grid gap-1 text-[9px] text-(--muted)">
                Strategy
                <Dropdown
                  label="Retry strategy"
                  value={strategy}
                  options={strategies.map((value) => ({ value, label: value }))}
                  onChange={setStrategy}
                  className="h-8 w-full"
                />
              </label>
            </div>
          </details>
          {(error || serviceError) && (
            <p role="alert" className="text-[10px] text-(--danger)">
              {error || serviceError}
            </p>
          )}
          <footer className="flex justify-end gap-2 border-t border-(--line) pt-3">
            <button
              type="button"
              disabled={loading}
              className="h-8 rounded border border-(--line) px-3 text-[10px] text-(--muted) hover:bg-(--hover)"
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="h-8 rounded bg-(--accent) px-3 text-[10px] font-semibold text-(--inverse) hover:bg-(--accent-hover)"
            >
              {loading ? "Queueing..." : "Queue message"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
