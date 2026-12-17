import { useEffect, useMemo, useState } from "react";
import type { MessageStatus, ScheduledMessage } from "./types";
import { getLatestMessageStatus, getQueueName } from "./utils/message";
import { useGetMessages } from "./services/useGetMessages";
import { useGetFlows } from "./services/useGetFlows";
import { useGetMessage } from "./services/useGetMessage";
import { useGetHealth } from "./services/useGetHealth";
import { useCreateMessage } from "./services/useCreateMessage";
import { useRetryMessage } from "./services/useRetryMessage";
import { useCancelMessage } from "./services/useCancelMessage";
import { useLogout } from "./services/useLogout";
import { AuthPage, type AuthMode } from "./components/AuthPage";
import { DashboardHeader } from "./components/DashboardHeader";
import { FlowWorkspace } from "./components/FlowWorkspace";
import { MessageFilters } from "./components/MessageFilters";
import { MessageWorkspace } from "./components/MessageWorkspace";
import {
  NewMessageDialog,
  type NewMessageDraft,
} from "./components/NewMessageDialog";
import { OverviewHeader } from "./components/OverviewHeader";
import { Toast, formatFlowName } from "./components/shared";
import type { DateSort, Page, ViewMode } from "./components/types";
import { matchesQueryExpression } from "./query";

function Dashboard() {
  const {
    data: serviceMessages,
    loading: messagesLoading,
    error: messagesError,
    getMessages,
  } = useGetMessages();
  const { data: flows, getFlows } = useGetFlows();
  const { getMessage, loading: historyLoading } = useGetMessage();
  const { status: apiHealth } = useGetHealth();
  const {
    createMessage: createServiceMessage,
    loading: creatingMessage,
    error: createError,
  } = useCreateMessage();
  const { retryMessage: retryServiceMessage } = useRetryMessage();
  const { cancelMessage: cancelServiceMessage } = useCancelMessage();
  const { logout } = useLogout();
  const [authenticated, setAuthenticated] = useState(true);
  const [authMode, setAuthMode] = useState<AuthMode>("login");
  const [messages, setMessages] = useState<ScheduledMessage[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [page, setPage] = useState<Page>("messages");
  const [query, setQuery] = useState("");
  const [queryHistory, setQueryHistory] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState<DateSort>("created");
  const [sortNewest, setSortNewest] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>("normal");
  const [selectedFlow, setSelectedFlow] = useState<string | null>(null);
  const [flowSearch, setFlowSearch] = useState("");
  const [flowStatus, setFlowStatus] = useState<MessageStatus | "all">("all");
  const [notice, setNotice] = useState("");
  const [showNewMessage, setShowNewMessage] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(new Date().toISOString());
  const [periodEnd, setPeriodEnd] = useState(() =>
    toDateTimeInputValue(new Date()),
  );
  const [periodStart, setPeriodStart] = useState(() => {
    const start = new Date();
    start.setDate(start.getDate() - 29);
    start.setHours(0, 0, 0, 0);
    return toDateTimeInputValue(start);
  });

  useEffect(() => {
    setMessages(serviceMessages);
    if (!selectedId && serviceMessages[0]) {
      setSelectedId(serviceMessages[0].id);
      setSelectedFlow(getQueueName(serviceMessages[0]) ?? null);
    }
  }, [serviceMessages, selectedId]);

  const period = useMemo(() => {
    const start = parseDateInput(periodStart);
    const end = parseDateInput(periodEnd);
    const format = (date: Date) =>
      new Intl.DateTimeFormat("en", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }).format(date);
    const label =
      start && end
        ? `${format(start)} – ${format(end)}`
        : start
          ? `From ${format(start)}`
          : end
            ? `Until ${format(end)}`
            : "All time";
    return {
      start: start?.getTime() ?? Number.NEGATIVE_INFINITY,
      end: end?.getTime() ?? Number.POSITIVE_INFINITY,
      label,
      hasFullRange: start !== null && end !== null,
    };
  }, [periodStart, periodEnd]);
  const periodMessages = useMemo(
    () =>
      messages.filter((message) => {
        const created = new Date(message.createdAt).getTime();
        return created >= period.start && created <= period.end;
      }),
    [messages, period],
  );
  const periodDays = period.hasFullRange
    ? Math.max(1, Math.ceil((period.end - period.start) / 86_400_000))
    : null;

  const counts = useMemo(
    () =>
      periodMessages.reduce(
        (total, message) => {
          total[getLatestMessageStatus(message)]++;
          return total;
        },
        {
          queued: 0,
          processing: 0,
          completed: 0,
          failed: 0,
          cancelled: 0,
        } as Record<MessageStatus, number>,
      ),
    [periodMessages],
  );
  const activeFlow = selectedFlow ?? flows[0];
  const flowMessages = useMemo(
    () =>
      activeFlow
        ? messages.filter(
            (message) =>
              message.flow !== null && getQueueName(message) === activeFlow,
          )
        : [],
    [messages, activeFlow],
  );

  const visibleMessages = useMemo(() => {
    return messages
      .filter((message) =>
        matchesQueryExpression(query, (term) =>
          matchesMessageTerm(message, term),
        ),
      )
      .sort((a, b) => sortMessages(a, b, sortBy, sortNewest));
  }, [messages, query, sortBy, sortNewest]);

  const selected =
    visibleMessages.find((message) => message.id === selectedId) ??
    visibleMessages[0] ??
    messages.find((message) => message.id === selectedId);

  const flash = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 2600);
  };

  const refresh = async () => {
    const [response, flowsResponse] = await Promise.all([
      getMessages(),
      getFlows(),
    ]);
    setLastUpdated(new Date().toISOString());
    flash(response.error ?? flowsResponse.error ?? "Refreshed");
  };

  const refreshHistory = async (id: string) => {
    const response = await getMessage(id);
    if (response.data) {
      setMessages((current) =>
        current.map((message) =>
          message.id === id ? response.data! : message,
        ),
      );
      setLastUpdated(new Date().toISOString());
      flash("Event history refreshed");
    } else if (response.error) {
      flash(response.error);
    }
  };

  const retryMessage = async (id: string) => {
    setSelectedId(id);
    const response = await retryServiceMessage(id);
    if (response.data) {
      setMessages((current) =>
        current.map((message) =>
          message.id === id ? response.data! : message,
        ),
      );
      flash("Message added back to the queue");
    } else if (response.error) {
      flash(response.error);
    }
  };

  const cancelMessage = async (id: string) => {
    setSelectedId(id);
    const response = await cancelServiceMessage(id);
    if (!response.error) {
      const refreshed = await getMessages();
      if (refreshed.data) setMessages(refreshed.data);
      await getFlows();
      flash("Queued message cancelled");
    } else if (response.error) {
      flash(response.error);
    }
  };

  const runQuery = () => {
    const submitted = query.trim();
    if (submitted) {
      setQueryHistory((current) =>
        [submitted, ...current.filter((item) => item !== submitted)].slice(
          0,
          3,
        ),
      );
      flash(`Showing messages for “${submitted}”`);
    }
  };

  const resetFilters = () => {
    setQuery("");
  };

  const createMessage = async (draft: NewMessageDraft) => {
    const response = await createServiceMessage(draft);
    if (response.data) {
      const messageId = response.data.id;
      const refreshed = await getMessages();
      if (refreshed.data) setMessages(refreshed.data);
      await getFlows();
      setSelectedId(messageId);
      setPage("messages");
      setQuery("");
      setLastUpdated(new Date().toISOString());
      setShowNewMessage(false);
      flash("Message queued");
    } else if (response.error) {
      flash(response.error);
    }
  };

  if (!authenticated)
    return (
      <AuthPage
        mode={authMode}
        setMode={setAuthMode}
        onSubmit={() => setAuthenticated(true)}
      />
    );

  return (
    <div className="min-h-screen bg-(--canvas) font-sans text-(--text)">
      <DashboardHeader
        apiHealth={apiHealth}
        onNewMessage={() => setShowNewMessage(true)}
        onLogout={() => {
          void logout();
          setAuthMode("login");
          setAuthenticated(false);
        }}
        onHome={() => setPage("messages")}
      />
      <main className="mx-auto min-h-screen w-full max-w-435 px-6 pb-8 max-[620px]:px-3">
        <section className="mx-auto w-full pt-5">
          <OverviewHeader
            page={page}
            setPage={setPage}
            counts={counts}
            allCount={periodMessages.length}
            periodDays={periodDays}
            periodLabel={period.label}
            periodStart={periodStart}
            periodEnd={periodEnd}
            setPeriodStart={setPeriodStart}
            setPeriodEnd={setPeriodEnd}
            onEventTypeClick={(eventType) => {
              setPage("messages");
              const eventTypeQuery =
                eventType === "all"
                  ? ""
                  : `events.latest_type:${eventType === "cancelled" ? "canceled" : eventType} and `;
              setQuery(
                `${eventTypeQuery}events_at:${periodStart || "*"}..${periodEnd || "*"}`,
              );
            }}
          />
          {page === "messages" ? (
            <>
              <MessageFilters
                query={query}
                setQuery={setQuery}
                queryHistory={queryHistory}
                messages={messages}
                onRunQuery={runQuery}
                onReset={resetFilters}
                onRefresh={refresh}
              />
              <MessageWorkspace
                visibleMessages={visibleMessages}
                messagesCount={messages.length}
                loading={messagesLoading}
                error={messagesError}
                selected={selected}
                selectedId={selectedId}
                onSelect={setSelectedId}
                sortBy={sortBy}
                setSortBy={setSortBy}
                sortNewest={sortNewest}
                toggleSort={() => setSortNewest(!sortNewest)}
                flash={flash}
                onRetry={retryMessage}
                onCancel={cancelMessage}
                onRefreshHistory={(id) => {
                  void refreshHistory(id);
                }}
                historyLoading={historyLoading}
                viewMode={viewMode}
                setViewMode={setViewMode}
                updatedAt={lastUpdated}
              />
            </>
          ) : (
            <FlowWorkspace
              messages={messages}
              flows={flows}
              activeFlow={activeFlow}
              flowMessages={flowMessages}
              selectedId={selectedId}
              flowSearch={flowSearch}
              setFlowSearch={setFlowSearch}
              flowStatus={flowStatus}
              setFlowStatus={setFlowStatus}
              sortBy={sortBy}
              setSortBy={setSortBy}
              sortNewest={sortNewest}
              toggleSort={() => setSortNewest(!sortNewest)}
              onSelectFlow={setSelectedFlow}
              onSelectMessage={(id) => {
                setSelectedId(id);
                setPage("messages");
              }}
              onRefresh={refresh}
              updatedAt={lastUpdated}
              flash={flash}
            />
          )}
        </section>
      </main>
      {showNewMessage && (
        <NewMessageDialog
          onClose={() => setShowNewMessage(false)}
          loading={creatingMessage}
          serviceError={createError}
          onCreate={(draft) => {
            void createMessage(draft);
          }}
        />
      )}
      {notice && <Toast message={notice} onDismiss={() => setNotice("")} />}
    </div>
  );
}

function sortMessages(
  a: ScheduledMessage,
  b: ScheduledMessage,
  by: DateSort,
  newest: boolean,
) {
  const aTime =
    by === "created" ? new Date(a.createdAt).getTime() : latestEventTime(a);
  const bTime =
    by === "created" ? new Date(b.createdAt).getTime() : latestEventTime(b);
  return newest ? bTime - aTime : aTime - bTime;
}

function latestEventTime(message: ScheduledMessage) {
  return message.events.reduce(
    (latest, event) => Math.max(latest, new Date(event.occurredAt).getTime()),
    0,
  );
}

function matchesMessageTerm(message: ScheduledMessage, term: string) {
  const separator = term.indexOf(":");
  if (separator < 0)
    return `${message.id} ${getLatestMessageStatus(message)} ${JSON.stringify(message)}`
      .toLowerCase()
      .includes(term.toLowerCase());
  const key = term.slice(0, separator).toLowerCase();
  const rawValue = term.slice(separator + 1);
  const value = rawValue.toLowerCase();
  if (!value) return false;
  if (/^body\.(ciphertext|nonce)(\.|$)/.test(key)) return false;
  if (key === "events.latest_type" || key === "latest_type") {
    const status = value === "canceled" ? "cancelled" : value;
    return getLatestMessageStatus(message) === status;
  }
  if (key === "status" && value === "processing")
    return message.events.some((event) => event.type === "processing");
  if (key === "date") return matchDateRange(message, rawValue);
  if (
    [
      "created_at",
      "expires_at",
      "events.occurred_at",
      "events_at",
      "event_at",
    ].includes(key) &&
    value.includes("..")
  )
    return matchDateRange(message, `${key}:${rawValue}`);
  return getFieldValues(message, key).some(
    (item) =>
      item !== null &&
      typeof item !== "object" &&
      String(item).toLowerCase().includes(value),
  );
}

function toDateTimeInputValue(date: Date) {
  const localDate = new Date(
    date.getTime() - date.getTimezoneOffset() * 60_000,
  );
  return localDate.toISOString().slice(0, 16);
}

function parseDateInput(value: string) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function getFieldValues(record: unknown, path: string): unknown[] {
  const aliases: Record<string, string> = {
    _id: "id",
    created_at: "createdAt",
    expires_at: "expiresAt",
    "events.occurred_at": "events.occurredAt",
    events_at: "events.occurredAt",
    event_at: "events.occurredAt",
    "events.data.queue_name": "events.data.queue_name",
  };
  const resolvedPath = aliases[path] ?? path;
  return resolvedPath.split(".").reduce<unknown[]>(
    (values, segment) =>
      values.flatMap((value) => {
        if (Array.isArray(value))
          return value.flatMap((item) => getFieldValues(item, segment));
        if (value !== null && typeof value === "object") {
          const source = value as Record<string, unknown>;
          if (segment in source) return [source[segment]];
          if (segment === "occurredAt" && "occurred_at" in source)
            return [source.occurred_at];
        }
        return [];
      }),
    [record],
  );
}

function matchDateRange(message: ScheduledMessage, expression: string) {
  const [path, range] = expression.includes(":")
    ? [
        expression.slice(0, expression.indexOf(":")),
        expression.slice(expression.indexOf(":") + 1),
      ]
    : ["", expression];
  const separator = range.indexOf("..");
  if (separator < 0) return false;
  const startText = range.slice(0, separator);
  const endText = range.slice(separator + 2);
  const start =
    startText === "*"
      ? Number.NEGATIVE_INFINITY
      : new Date(
          startText.includes("T") ? startText : `${startText}T00:00:00`,
        ).getTime();
  const end =
    endText === "*"
      ? Number.POSITIVE_INFINITY
      : new Date(
          endText.includes("T") ? endText : `${endText}T23:59:59.999`,
        ).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return false;
  return getFieldValues(message, path).some((value) => {
    const time =
      typeof value === "string" || typeof value === "number"
        ? new Date(value).getTime()
        : Number.NaN;
    return time >= start && time <= end;
  });
}

export default Dashboard;
