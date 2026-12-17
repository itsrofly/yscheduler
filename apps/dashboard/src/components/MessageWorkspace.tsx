import { useState, type ReactNode } from "react";
import {
  Activity,
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  CircleAlert,
  Clock3,
  Code2,
  Copy,
  Layers3,
  ListFilter,
  MoreHorizontal,
  RefreshCw,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import type {
  EncryptedData,
  MessageEvent,
  MessageStatus,
  ScheduledMessage,
} from "../types";
import {
  fullTime,
  getLatestMessageStatus,
  getQueueName,
  relativeTime,
} from "../utils/message";
import { Dropdown } from "./Dropdown";
import {
  ActionButton,
  Empty,
  IconButton,
  LoadMoreSentinel,
  MessageRow,
  StatusPill,
} from "./shared";
import type { DateSort, ViewMode } from "./types";

/** Event history of the selected message, as shown in the detail panel. */
export type MessageHistoryView = {
  events: MessageEvent[];
  /** Events matching the history direction across all pages. */
  total: number;
  loading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  error?: string;
  /** Direction of the history: newest first (default) or oldest first. */
  newest: boolean;
  onToggleNewest: () => void;
  onRefresh: () => void;
  onLoadMore: () => void;
};

type Props = {
  visibleMessages: ScheduledMessage[];
  /** Messages matching the current filters across all pages. */
  total: number;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  loading: boolean;
  error?: string;
  selected?: ScheduledMessage;
  selectedId: string;
  onSelect: (id: string) => void;
  sortBy: DateSort;
  setSortBy: (sort: DateSort) => void;
  sortNewest: boolean;
  toggleSort: () => void;
  flash: (message: string) => void;
  onRetry: (id: string) => void;
  onCancel: (id: string) => void;
  history: MessageHistoryView;
  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => void;
  updatedAt: string;
};

export function MessageWorkspace({
  visibleMessages,
  total,
  hasMore,
  loadingMore,
  onLoadMore,
  loading,
  error,
  selected,
  selectedId,
  onSelect,
  sortBy,
  setSortBy,
  sortNewest,
  toggleSort,
  flash,
  onRetry,
  onCancel,
  history,
  viewMode,
  setViewMode,
  updatedAt,
}: Props) {
  return (
    <div className="grid h-[min(70vh,780px)] min-h-126.25 grid-rows-[minmax(0,1fr)] grid-cols-[minmax(255px,.76fr)_minmax(0,1.5fr)] animate-[enter_.45s_.11s_ease_both] overflow-hidden rounded-md border border-(--line) bg-(--panel) max-[1120px]:grid-cols-[minmax(220px,.72fr)_minmax(0,1.35fr)] max-[830px]:grid-cols-[minmax(210px,.8fr)_minmax(0,1.25fr)] max-[620px]:flex max-[620px]:h-auto max-[620px]:min-h-0 max-[620px]:flex-col">
      <section className="flex min-h-0 min-w-0 flex-col border-r border-line max-[620px]:border-r-0 max-[620px]:border-b">
        <div className="flex min-h-15.25 items-center justify-between border-b border-softline px-3.25 py-2.75">
          <div>
            <h2 className="flex items-center gap-1.75 font-display text-[13px] font-semibold">
              Messages
              <span className="grid h-4.25 min-w-4.75 place-items-center rounded border border-(--line) px-1 font-mono text-[9px] font-normal leading-none text-(--muted)">
                {total}
              </span>
            </h2>
            <p className="mt-1 text-[9px] text-(--muted)">
              Updated {relativeTime(updatedAt)}
            </p>
          </div>
          <div className="flex gap-0.75">
            <Dropdown
              label="Sort messages by"
              value={sortBy}
              options={[
                { value: "created", label: "Created" },
                { value: "event", label: "Event date" },
              ]}
              onChange={setSortBy}
              className="h-6.75 w-23.5"
            />
            <IconButton
              compact
              title={sortNewest ? "Newest first" : "Oldest first"}
              onClick={toggleSort}
            >
              {sortNewest ? <ArrowDown size={15} /> : <ArrowUp size={15} />}
            </IconButton>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto max-[620px]:grid max-[620px]:grid-cols-2">
          {error ? (
            <Empty
              icon={<CircleAlert size={22} />}
              title="Unable to load messages"
              detail={error}
            />
          ) : loading ? (
            <Empty
              icon={<Activity size={22} />}
              title="Loading messages"
              detail="Fetching messages from the service."
            />
          ) : visibleMessages.length === 0 ? (
            <Empty
              icon={<Search size={22} />}
              title="No messages found"
              detail="Try changing your query or filters."
            />
          ) : (
            <>
              {visibleMessages.map((message) => (
                <MessageRow
                  key={message.id}
                  message={message}
                  active={message.id === selectedId}
                  onClick={() => onSelect(message.id)}
                />
              ))}
              {loadingMore && (
                <p className="col-span-full px-3 py-2 text-[9px] text-(--muted)">
                  Loading more messages…
                </p>
              )}
              <LoadMoreSentinel
                enabled={hasMore && !loadingMore && !error}
                onVisible={onLoadMore}
              />
            </>
          )}
        </div>
        <div className="flex min-h-9.25 items-center justify-between gap-2 border-t border-softline px-3 text-[9px] text-(--muted)">
          <span>
            {loading
              ? "Loading messages"
              : error
                ? "Messages unavailable"
                : `Showing ${visibleMessages.length} of ${total} messages`}
          </span>
        </div>
      </section>
      <MessageDetail
        message={selected}
        flash={flash}
        onRetry={onRetry}
        onCancel={onCancel}
        history={history}
        viewMode={viewMode}
        setViewMode={setViewMode}
      />
    </div>
  );
}

function MessageDetail({
  message,
  flash,
  onRetry,
  onCancel,
  history,
  viewMode,
  setViewMode,
}: {
  message?: ScheduledMessage;
  flash: (message: string) => void;
  onRetry: (id: string) => void;
  onCancel: (id: string) => void;
  history: MessageHistoryView;
  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => void;
}) {
  return (
    <section className="flex min-h-0 min-w-0 flex-col overflow-y-auto px-4.25 pt-3.75 max-[1120px]:px-3 max-[620px]:min-h-125 max-[620px]:overflow-visible max-[620px]:px-3">
      {message ? (
        <>
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="font-mono text-[9px] tracking-[1.05px] text-(--faint)">
                MESSAGE DETAIL
              </span>
              <h2 className="mt-1.25 flex items-center gap-1.75 font-mono text-[13px] font-medium text-(--text) max-[620px]:text-[11px]">
                {message.id}
                <IconButton
                  title="Copy message ID"
                  onClick={() => {
                    void navigator.clipboard?.writeText(message.id);
                    flash("Message ID copied");
                  }}
                >
                  <Copy size={13} />
                </IconButton>
              </h2>
            </div>
            <div className="flex items-center gap-1.5">
              {getLatestMessageStatus(message) === "queued" ? (
                <ActionButton
                  tone="danger"
                  onClick={() => onCancel(message.id)}
                >
                  <X size={14} />
                  Cancel
                </ActionButton>
              ) : getLatestMessageStatus(message) !== "completed" ? (
                <ActionButton tone="retry" onClick={() => onRetry(message.id)}>
                  <RotateCcw size={14} />
                  Retry
                </ActionButton>
              ) : null}
            </div>
          </div>
          <div className="mt-3.25 flex flex-wrap items-center gap-2.25 text-[9px] text-(--muted)">
            <StatusPill status={getLatestMessageStatus(message)} />
            <span className="h-3 w-px bg-(--line)" />
            <span className="flex items-center gap-1.25">
              <Clock3 size={13} />
              Created {fullTime(message.createdAt)}
            </span>
            <span className="h-3 w-px bg-(--line)" />
            <span className="font-mono text-(--muted)">{message.method}</span>
          </div>
          <div className="mt-3.25 flex min-w-0 items-center gap-2.5 rounded border border-(--line) bg-(--input) px-2.5 py-2.25">
            <span className="shrink-0 font-mono text-[8px] tracking-[.6px] text-(--muted)">
              ENDPOINT
            </span>
            <code className="flex-1 overflow-hidden text-ellipsis whitespace-nowrap font-mono text-[9px] text-(--string)">
              {message.url}
            </code>
            <IconButton
              title="Copy endpoint"
              onClick={() => {
                void navigator.clipboard?.writeText(message.url);
                flash("Endpoint copied");
              }}
            >
              <Copy size={13} />
            </IconButton>
          </div>
          <div className="mt-2.25 border-t border-softline pt-3.25">
            <div className="flex items-center gap-2.25">
              <h3 className="text-[11px] font-semibold text-(--text)">
                Payload
              </h3>
              <ViewSwitch mode={viewMode} setMode={setViewMode} />
            </div>
            <PayloadView message={message} mode={viewMode} onCopy={flash} />
          </div>
          <div className="mt-4.5 flex min-h-0 flex-col">
            <div className="flex items-center gap-2.25">
              <h3 className="text-[11px] font-semibold text-(--text)">
                History
              </h3>
              <span className="text-[9px] text-(--muted)">
                {history.newest ? "Newest first" : "Oldest first"}
              </span>
              <span className="flex-1" />
              <IconButton
                compact
                title={history.newest ? "Newest first" : "Oldest first"}
                onClick={history.onToggleNewest}
              >
                {history.newest ? (
                  <ArrowDown size={15} />
                ) : (
                  <ArrowUp size={15} />
                )}
              </IconButton>
              <IconButton
                compact
                title="Refresh event history"
                disabled={history.loading}
                onClick={history.onRefresh}
              >
                <RefreshCw
                  size={14}
                  className={history.loading ? "animate-spin" : undefined}
                />
              </IconButton>
            </div>
            <EventHistory key={message.id} history={history} onCopy={flash} />
          </div>
        </>
      ) : (
        <Empty
          icon={<Layers3 size={24} />}
          title="Select a message"
          detail="Choose a message to inspect its delivery history."
        />
      )}
    </section>
  );
}

function EventHistory({
  history,
  onCopy,
}: {
  history: MessageHistoryView;
  onCopy: (message: string) => void;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { events, total, loading, error, hasMore, loadingMore, onLoadMore } =
    history;

  if (error && events.length === 0)
    return <p className="mt-3 text-[10px] text-(--danger)">{error}</p>;
  if (loading && events.length === 0)
    return <p className="mt-3 text-[10px] text-(--muted)">Loading history…</p>;

  return (
    <div className="mt-2.5 ml-px">
      {events.map((event, index) => (
        <TimelineEvent
          key={event.id}
          event={event}
          last={index === events.length - 1 && !hasMore}
          expanded={expandedId === event.id}
          onToggle={() =>
            setExpandedId((current) => (current === event.id ? null : event.id))
          }
          onCopy={onCopy}
        />
      ))}
      {loadingMore && (
        <p className="px-1 py-2 text-[9px] text-(--muted)">
          Loading more events…
        </p>
      )}
      <LoadMoreSentinel
        enabled={hasMore && !loadingMore && !error}
        onVisible={onLoadMore}
      />
      <div className="mt-2 flex min-h-9.25 items-center justify-between gap-2 px-1 text-[9px] text-(--muted)">
        <span>
          {error ? error : `Showing ${events.length} of ${total} events`}
        </span>
      </div>
    </div>
  );
}

function TimelineEvent({
  event,
  last,
  expanded,
  onToggle,
  onCopy,
}: {
  event: MessageEvent;
  last: boolean;
  expanded: boolean;
  onToggle: () => void;
  onCopy: (message: string) => void;
}) {
  const icons = {
    queued: <Clock3 size={13} />,
    processing: <Activity size={13} />,
    failed: <CircleAlert size={13} />,
    completed: <Check size={13} />,
    uncaught_failure: <CircleAlert size={13} />,
    retry: <RotateCcw size={13} />,
    canceled: <X size={13} />,
  };
  const colors: Record<MessageEvent["type"], string> = {
    queued: "border-(--warning) text-warning",
    processing: "border-(--info) text-(--info)",
    failed: "border-(--danger) text-danger",
    completed: "border-(--success) text-success",
    uncaught_failure: "border-(--danger) text-danger",
    retry: "border-(--info) text-(--info)",
    canceled: "border-(--muted) text-(--muted)",
  };
  return (
    <div className="flex min-h-11.75 gap-2.5">
      <div
        className={`relative flex w-4.5 shrink-0 justify-center pt-3 after:absolute after:top-7.25 after:-bottom-px after:left-2 after:w-px after:bg-(--line) after:content-[""] ${last ? "after:hidden" : ""}`}
      >
        <span
          className={`z-1 grid h-4.25 w-4.25 place-items-center rounded-full border bg-(--subtle) text-(--muted) ${colors[event.type]}`}
        >
          {icons[event.type]}
        </span>
      </div>
      <div className="min-w-0 flex-1 border-b border-(--line) pb-1.75">
        <button
          type="button"
          className="flex min-h-9.5 w-full items-center justify-between gap-3 text-left hover:bg-(--hover)"
          aria-expanded={expanded}
          onClick={onToggle}
        >
          <span className="min-w-0">
            <b className="block text-[10px] font-medium text-(--text)">
              {eventTitle(event)}
            </b>
          </span>
          <span className="flex shrink-0 items-center gap-2">
            <time
              className="font-mono text-[8px] text-(--muted)"
              title={new Date(event.occurredAt).toLocaleString()}
            >
              {relativeTime(event.occurredAt)}
            </time>
            <ChevronDown
              size={14}
              className={`text-(--muted) transition-transform ${expanded ? "rotate-180" : ""}`}
            />
          </span>
        </button>
        {expanded && <EventData event={event} onCopy={onCopy} />}
      </div>
    </div>
  );
}

function eventTitle(event: MessageEvent) {
  switch (event.type) {
    case "queued":
      return "Queued";
    case "processing":
      return "Processing";
    case "failed":
      return "Failed";
    case "completed":
      return "Completed";
    case "uncaught_failure":
      return "Uncaught failure";
    case "retry":
      return "Retry";
    case "canceled":
      return "Canceled";
  }
}

function EventData({
  event,
  onCopy,
}: {
  event: MessageEvent;
  onCopy: (message: string) => void;
}) {
  switch (event.type) {
    case "queued":
    case "retry":
      return (
        <EventDataPanel>
          <EventDataRow
            label="queue_name"
            value={event.data.queue_name}
            onCopy={onCopy}
          />
        </EventDataPanel>
      );
    case "processing":
      return (
        <EventDataPanel>
          <EventDataRow
            label="attempt"
            value={String(event.data.attempt)}
            onCopy={onCopy}
          />
        </EventDataPanel>
      );
    case "failed":
      return (
        <EventDataPanel>
          <EventDataRow
            label="attempt"
            value={String(event.data.attempt)}
            onCopy={onCopy}
          />
          <EventDataRow
            label="remaining_attempts"
            value={String(event.data.remaining_attempts)}
            onCopy={onCopy}
          />
          <EventDataRow
            label="reason"
            value={event.data.reason}
            onCopy={onCopy}
          />
        </EventDataPanel>
      );
    case "completed":
      return (
        <EventDataPanel>
          <EventDataRow
            label="attempts"
            value={String(event.data.attempts)}
            onCopy={onCopy}
          />
          <EventDataRow
            label="status"
            value={event.data.status}
            onCopy={onCopy}
          />
          <EventDataRow
            label="response"
            value={event.data.response || "(empty response)"}
            onCopy={onCopy}
            multiline
          />
        </EventDataPanel>
      );
    case "uncaught_failure":
      return (
        <EventDataPanel>
          <EventDataRow
            label="reason"
            value={event.data.reason}
            onCopy={onCopy}
          />
        </EventDataPanel>
      );
    case "canceled":
      return (
        <EventDataPanel>
          <p className="text-[10px] text-(--muted)">
            This event has no additional data.
          </p>
        </EventDataPanel>
      );
  }
}

function EventDataPanel({ children }: { children: ReactNode }) {
  return (
    <div className="mb-2 mt-1 rounded border border-(--line) bg-(--input) px-3 py-2">
      {children}
    </div>
  );
}

function EventDataRow({
  label,
  value,
  onCopy,
  multiline = false,
}: {
  label: string;
  value: string;
  onCopy: (message: string) => void;
  multiline?: boolean;
}) {
  return (
    <div className="grid grid-cols-[minmax(70px,.25fr)_minmax(0,1fr)] items-start gap-2 py-1">
      <span className="font-mono text-[9px] text-(--muted)">{label}</span>
      <div className="min-w-0 text-[10px] text-(--text)">
        <button
          type="button"
          title={`Copy ${label}`}
          className={`block max-w-full cursor-pointer text-left font-mono text-(--text-secondary) hover:text-(--text) ${multiline ? "whitespace-pre-wrap wrap-break-word" : "truncate"}`}
          onClick={() => {
            void navigator.clipboard?.writeText(value);
            onCopy(`Copied ${label}`);
          }}
        >
          {value}
        </button>
      </div>
    </div>
  );
}

function ViewSwitch({
  mode,
  setMode,
}: {
  mode: ViewMode;
  setMode: (mode: ViewMode) => void;
}) {
  const options: { value: ViewMode; label: string; icon: ReactNode }[] = [
    {
      value: "normal",
      label: "Formatted view",
      icon: <ListFilter size={14} />,
    },
    { value: "json", label: "JSON view", icon: <Code2 size={14} /> },
  ];
  return (
    <div
      className="ml-auto flex gap-0.5 rounded border border-(--line) bg-(--input) p-0.5"
      role="group"
      aria-label="Payload view mode"
    >
      {options.map((option) => (
        <button
          key={option.value}
          title={option.label}
          aria-label={option.label}
          className={`grid h-5.25 w-6 place-items-center rounded-[3px] ${mode === option.value ? "bg-(--raised) text-(--accent)" : "bg-transparent text-(--muted) hover:text-(--text)"}`}
          onClick={() => setMode(option.value)}
        >
          {option.icon}
        </button>
      ))}
    </div>
  );
}

function PayloadView({
  message,
  mode,
  onCopy,
}: {
  message: ScheduledMessage;
  mode: ViewMode;
  onCopy: (message: string) => void;
}) {
  const frame =
    "mt-2 overflow-auto rounded border border-(--line) bg-(--input)";
  const documentJson = JSON.stringify(
    {
      _id: message.id,
      url: message.url,
      method: message.method,
      body: message.body,
      headers: message.headers,
      flow: message.flow,
      retry: message.retry,
      delay: message.delay,
      created_at: message.createdAt,
      expires_at: message.expiresAt,
    },
    null,
    2,
  );
  if (mode === "json")
    return (
      <div className={`${frame} relative max-h-43.75 group`}>
        <PayloadCopyButton onCopy={onCopy} value={documentJson} />
        <pre className="p-2.5 font-mono text-[9px] leading-[1.55] text-(--text)">
          {documentJson}
        </pre>
      </div>
    );
  return (
    <div
      className={`${frame} relative max-h-43.75 p-2.25 px-2.5 font-mono text-[9px] text-(--text) group`}
    >
      <PayloadCopyButton onCopy={onCopy} value={documentJson} />
      <PayloadLine name="_id">
        <CopyableValue
          field="_id"
          value={message.id}
          onCopy={onCopy}
          className="text-(--id)"
        >
          ObjectId('{message.id}')
        </CopyableValue>
      </PayloadLine>
      <PayloadLine name="url">
        <CopyableValue
          field="url"
          value={message.url}
          onCopy={onCopy}
          className="text-(--string)"
        >
          &quot;{message.url}&quot;
        </CopyableValue>
      </PayloadLine>
      <PayloadLine name="method">
        <CopyableValue
          field="method"
          value={message.method}
          onCopy={onCopy}
          className="text-(--string)"
        >
          &quot;{message.method}&quot;
        </CopyableValue>
      </PayloadLine>
      <PayloadDetails name="body" value={message.body} onCopy={onCopy}>
        {message.body && (
          <EncryptedEntries name="body" value={message.body} onCopy={onCopy} />
        )}
      </PayloadDetails>
      <PayloadDetails name="headers" value={message.headers} onCopy={onCopy}>
        {message.headers && (
          <EncryptedEntries
            name="headers"
            value={message.headers}
            onCopy={onCopy}
          />
        )}
      </PayloadDetails>
      <PayloadDetails name="flow" value={message.flow} onCopy={onCopy}>
        {message.flow && (
          <>
            <PayloadLine name="key">
              <PayloadValue
                field="flow.key"
                value={message.flow.key}
                onCopy={onCopy}
              />
            </PayloadLine>
            <PayloadLine name="rate">
              <PayloadLong
                field="flow.rate"
                value={message.flow.rate}
                onCopy={onCopy}
              />
            </PayloadLine>
            <PayloadLine name="period">
              <PayloadLong
                field="flow.period"
                value={message.flow.period}
                onCopy={onCopy}
              />
            </PayloadLine>
            <PayloadLine name="concurrency">
              <PayloadLong
                field="flow.concurrency"
                value={message.flow.concurrency ?? null}
                onCopy={onCopy}
              />
            </PayloadLine>
          </>
        )}
      </PayloadDetails>
      <details>
        <summary className="flex min-h-5 cursor-pointer list-none items-center gap-2.5 [&::-webkit-details-marker]:hidden">
          <span className="w-18.25 shrink-0 text-(--muted)">retry</span>
          <span>Object (3)</span>
        </summary>
        <div className="ml-22.75">
          <PayloadLine name="attempts">
            <PayloadLong
              field="retry.attempts"
              value={message.retry.attempts}
              onCopy={onCopy}
            />
          </PayloadLine>
          <PayloadLine name="delay">
            <PayloadLong
              field="retry.delay"
              value={message.retry.delay}
              onCopy={onCopy}
            />
          </PayloadLine>
          <PayloadLine name="strategy">
            <PayloadValue
              field="retry.strategy"
              value={message.retry.strategy}
              onCopy={onCopy}
            />
          </PayloadLine>
        </div>
      </details>
      <PayloadLine name="delay">
        <PayloadLong field="delay" value={message.delay} onCopy={onCopy} />
      </PayloadLine>
      <PayloadLine name="created_at">
        <CopyableValue
          field="created_at"
          value={message.createdAt}
          onCopy={onCopy}
          className="overflow-hidden text-ellipsis whitespace-nowrap text-(--date)"
        >
          ISODate(&apos;{message.createdAt}&apos;)
        </CopyableValue>
      </PayloadLine>
      <PayloadLine name="expires_at">
        <CopyableValue
          field="expires_at"
          value={message.expiresAt}
          onCopy={onCopy}
          className="overflow-hidden text-ellipsis whitespace-nowrap text-(--date)"
        >
          ISODate(&apos;{message.expiresAt}&apos;)
        </CopyableValue>
      </PayloadLine>
    </div>
  );
}

function PayloadDetails({
  name,
  value,
  onCopy,
  children,
}: {
  name: string;
  value: unknown;
  onCopy: (message: string) => void;
  children: ReactNode;
}) {
  if (value === null)
    return (
      <PayloadLine name={name}>
        <CopyableValue field={name} value="null" onCopy={onCopy}>
          null
        </CopyableValue>
      </PayloadLine>
    );
  return (
    <details>
      <summary className="flex min-h-5 cursor-pointer list-none items-center gap-2.5 [&::-webkit-details-marker]:hidden">
        <span className="w-18.25 shrink-0 text-(--muted)">{name}</span>
        <span>Object ({Object.keys(value as object).length})</span>
      </summary>
      <div className="ml-22.75">{children}</div>
    </details>
  );
}

function CopyableValue({
  field,
  value,
  onCopy,
  children,
  className = "",
}: {
  field: string;
  value: string;
  onCopy: (message: string) => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={`cursor-pointer text-left hover:underline hover:decoration-dotted ${className}`}
      title={`Copy ${field}`}
      onClick={() => {
        void navigator.clipboard?.writeText(value);
        onCopy(`Copied ${field}`);
      }}
    >
      {children}
    </button>
  );
}

// Integers are stored as BSON Int64 (the bson crate serializes every u32/u64 that way), so the
// payload shows them as Long(...).
function PayloadLong({
  field,
  value,
  onCopy,
}: {
  field: string;
  value: number | null;
  onCopy: (message: string) => void;
}) {
  if (value === null)
    return (
      <CopyableValue field={field} value="null" onCopy={onCopy}>
        null
      </CopyableValue>
    );
  return (
    <CopyableValue field={field} value={String(value)} onCopy={onCopy}>
      Long('{value}')
    </CopyableValue>
  );
}

function EncryptedEntries({
  name,
  value,
  onCopy,
}: {
  name: string;
  value: EncryptedData;
  onCopy: (message: string) => void;
}) {
  return (
    <>
      {Object.entries(value).map(([key, entry]) => (
        <PayloadLine key={key} name={key}>
          <PayloadValue
            field={`${name}.${key}`}
            value={entry}
            onCopy={onCopy}
          />
        </PayloadLine>
      ))}
    </>
  );
}

function PayloadValue({
  field,
  value,
  onCopy,
}: {
  field: string;
  value: unknown;
  onCopy: (message: string) => void;
}) {
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value);
    const label = Array.isArray(value)
      ? `Array (${value.length})`
      : `Object (${entries.length})`;
    return (
      <details className="inline-block align-top">
        <summary className="cursor-pointer list-none text-(--text-secondary) [&::-webkit-details-marker]:hidden">
          {label}
        </summary>
        <div className="ml-2 border-l border-(--line) pl-2">
          {entries.map(([key, nestedValue]) => (
            <div key={key} className="py-0.5">
              <span className="text-(--muted)">
                {Array.isArray(value) ? key : `${key}: `}
              </span>
              <PayloadValue
                field={`${field}.${key}`}
                value={nestedValue}
                onCopy={onCopy}
              />
            </div>
          ))}
        </div>
      </details>
    );
  }
  const isString = typeof value === "string";
  const rawValue = isString ? value : String(value);
  return (
    <CopyableValue
      field={field}
      value={rawValue}
      onCopy={onCopy}
      className={isString ? "text-(--string)" : ""}
    >
      {JSON.stringify(value) ?? "null"}
    </CopyableValue>
  );
}

function PayloadCopyButton({
  value,
  onCopy,
}: {
  value: string;
  onCopy: (message: string) => void;
}) {
  return (
    <button
      type="button"
      title="Copy payload"
      className="absolute right-2 top-2 z-10 grid h-7 w-7 translate-y-1 place-items-center rounded border border-(--line) bg-(--raised) text-(--muted) opacity-0 shadow-sm transition group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100 hover:text-(--text)"
      onClick={() => {
        void navigator.clipboard?.writeText(value);
        onCopy("Copied payload");
      }}
    >
      <Copy size={13} />
    </button>
  );
}

function PayloadLine({
  name,
  children,
}: {
  name: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-5 items-center gap-2.5">
      <span className="w-18.25 shrink-0 text-(--muted)">{name}</span>
      {children}
    </div>
  );
}
