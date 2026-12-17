import { useCallback, useEffect, useMemo, useState } from "react";
import type { MessageStats, MessageStatus, ScheduledMessage } from "./types";
import { getQueueName } from "./utils/message";
import { useDebouncedValue } from "./utils/use-debounced-value";
import { SESSION_EXPIRED_EVENT } from "./services/config";
import { useGetUser } from "./services/useGetUser";
import { useGetMessages } from "./services/useGetMessages";
import { useGetMessageStats } from "./services/useGetMessageStats";
import { useGetFlows } from "./services/useGetFlows";
import { useGetFlow } from "./services/useGetFlow";
import { useGetMessage } from "./services/useGetMessage";
import { useGetMessageEvents } from "./services/useGetMessageEvents";
import { useGetHealth } from "./services/useGetHealth";
import { useCreateMessage } from "./services/useCreateMessage";
import { useRetryMessage } from "./services/useRetryMessage";
import { useCancelMessage } from "./services/useCancelMessage";
import { useLogout } from "./services/useLogout";
import { AuthPage } from "./components/AuthPage";
import { ApiTokenPanel } from "./components/ApiTokenPanel";
import { DashboardHeader } from "./components/DashboardHeader";
import { FlowWorkspace } from "./components/FlowWorkspace";
import { MessageFilters } from "./components/MessageFilters";
import {
  MessageWorkspace,
  type MessageHistoryView,
} from "./components/MessageWorkspace";
import {
  NewMessageDialog,
  type NewMessageDraft,
} from "./components/NewMessageDialog";
import { OverviewHeader } from "./components/OverviewHeader";
import { Toast, formatFlowName } from "./components/shared";
import type { DateSort, Page, ViewMode } from "./components/types";

function Dashboard() {
  const {
    data: user,
    loading: sessionLoading,
    error: sessionError,
    status: sessionStatus,
    getUser,
  } = useGetUser();
  const [sessionNotice, setSessionNotice] = useState<string>();

  const signedOut = useCallback(
    (reason: "logout" | "expired") => {
      setSessionNotice(
        reason === "expired"
          ? "Your session expired. Log in again to continue."
          : undefined,
      );
      void getUser();
    },
    [getUser],
  );

  if (!user) {
    if (sessionLoading) return <div className="min-h-screen bg-(--canvas)" />;
    const unauthorized = sessionStatus === 401 || sessionStatus === 403;
    return (
      <AuthPage
        onSubmit={() => {
          setSessionNotice(undefined);
          void getUser();
        }}
        notice={sessionNotice ?? (unauthorized ? undefined : sessionError)}
      />
    );
  }

  return <DashboardView onSignedOut={signedOut} />;
}

// Rendered only while a session exists, so backend data is never requested
// before sign-in.
function DashboardView({
  onSignedOut,
}: {
  onSignedOut: (reason: "logout" | "expired") => void;
}) {
  // Each view asks the messages and flows services for its own filtered result, one page at a time.
  const { getMessage } = useGetMessage();
  // A message opened from the flow view may be outside the current list; it is fetched by id.
  const [fetchedSelected, setFetchedSelected] = useState<ScheduledMessage>();
  const { status: apiHealth } = useGetHealth();
  const {
    createMessage: createServiceMessage,
    loading: creatingMessage,
    error: createError,
  } = useCreateMessage();
  const { retryMessage: retryServiceMessage } = useRetryMessage();
  const { cancelMessage: cancelServiceMessage } = useCancelMessage();
  const { logout } = useLogout();
  useEffect(() => {
    const handleExpired = () => onSignedOut("expired");
    window.addEventListener(SESSION_EXPIRED_EVENT, handleExpired);
    return () =>
      window.removeEventListener(SESSION_EXPIRED_EVENT, handleExpired);
  }, [onSignedOut]);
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

  const debouncedQuery = useDebouncedValue(query, 250);
  const debouncedFlowSearch = useDebouncedValue(flowSearch, 250);
  // `flows` is the paginated flow search result. The first one is the default flow.
  const {
    data: flows,
    total: flowsTotal,
    hasMore: hasMoreFlows,
    loadingMore: loadingMoreFlows,
    loadMore: loadMoreFlows,
    getFlows: getFlowList,
  } = useGetFlows({ query: debouncedFlowSearch });
  const activeFlow = selectedFlow ?? flows[0]?.queueName;
  const { data: activeSummary, getFlow: getActiveFlow } =
    useGetFlow(activeFlow);
  const {
    data: visibleMessages,
    total: messagesTotal,
    hasMore: hasMoreMessages,
    loadingMore: loadingMoreMessages,
    loadMore: loadMoreMessages,
    loading: messagesLoading,
    error: messagesError,
    getMessages: getListMessages,
  } = useGetMessages({
    query: debouncedQuery,
    sort: sortBy,
    newest: sortNewest,
  });
  const { data: stats, getMessageStats: getPeriodStats } = useGetMessageStats({
    from: periodStart,
    to: periodEnd,
  });
  const {
    data: flowSourceMessages,
    total: flowMessagesTotal,
    hasMore: hasMoreFlowMessages,
    loadingMore: loadingMoreFlowMessages,
    loadMore: loadMoreFlowMessages,
    getMessages: getFlowMessages,
  } = useGetMessages({
    // Without an active flow the service would return every message, so no request is made.
    flow: activeFlow,
    status: flowStatus === "all" ? undefined : flowStatus,
    sort: sortBy,
    newest: sortNewest,
  });
  const flowMessages = activeFlow ? flowSourceMessages : [];

  const refreshFlows = async () => {
    const responses = await Promise.all([getFlowList(), getActiveFlow()]);
    return responses.find((response) => response.error) ?? responses[0];
  };

  // A change to any message always refreshes every view that shows messages.
  const refreshMessages = async () => {
    const responses = await Promise.all([
      getListMessages(),
      getPeriodStats(),
      getFlowMessages(),
    ]);
    return responses.find((response) => response.error) ?? responses[0];
  };

  useEffect(() => {
    if (!selectedId && visibleMessages[0]) {
      setSelectedId(visibleMessages[0].id);
      setSelectedFlow(getQueueName(visibleMessages[0]) ?? null);
    }
  }, [visibleMessages, selectedId]);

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
  const periodDays = period.hasFullRange
    ? Math.max(1, Math.ceil((period.end - period.start) / 86_400_000))
    : null;

  // Counts come from the stats service for the selected period; the client never sums messages.
  const counts = stats?.counts ?? emptyCounts;
  const periodTotal: MessageStats["total"] = stats?.total ?? 0;

  const selected =
    visibleMessages.find((message) => message.id === selectedId) ??
    flowMessages.find((message) => message.id === selectedId) ??
    (fetchedSelected?.id === selectedId ? fetchedSelected : undefined) ??
    visibleMessages[0];

  // The history belongs to the message shown in the detail panel, and is paged separately from it.
  const [historyNewest, setHistoryNewest] = useState(true);
  const {
    events: historyEvents,
    total: historyTotal,
    hasMore: hasMoreEvents,
    loading: eventsLoading,
    loadingMore: loadingMoreEvents,
    error: eventsError,
    refresh: refreshEvents,
    loadMore: loadMoreEvents,
  } = useGetMessageEvents(selected?.id, { newest: historyNewest });
  const historyView: MessageHistoryView = {
    events: historyEvents,
    total: historyTotal,
    loading: eventsLoading,
    loadingMore: loadingMoreEvents,
    hasMore: hasMoreEvents,
    error: eventsError,
    newest: historyNewest,
    onToggleNewest: () => setHistoryNewest((current) => !current),
    onRefresh: () => {
      void refreshHistory();
    },
    onLoadMore: () => {
      void loadMoreEvents().then((response) => {
        if (response.error) flash(response.error);
      });
    },
  };

  useEffect(() => {
    const known =
      visibleMessages.some((message) => message.id === selectedId) ||
      flowMessages.some((message) => message.id === selectedId);
    if (!selectedId || known) return;
    let cancelled = false;
    void getMessage(selectedId).then((response) => {
      if (!cancelled && response.data) setFetchedSelected(response.data);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedId, getMessage, visibleMessages, flowMessages]);

  const flash = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 2600);
  };

  const refresh = async () => {
    const [response, flowsResponse, historyResponse] = await Promise.all([
      refreshMessages(),
      refreshFlows(),
      refreshEvents(),
    ]);
    setLastUpdated(new Date().toISOString());
    flash(
      response.error ??
        flowsResponse.error ??
        historyResponse.error ??
        "Refreshed",
    );
  };

  // Only the newest events are fetched; older pages already on screen are kept.
  const refreshHistory = async () => {
    const response = await refreshEvents();
    if (response.error) flash(response.error);
    else setLastUpdated(new Date().toISOString());
  };

  const retryMessage = async (id: string) => {
    setSelectedId(id);
    const response = await retryServiceMessage(id);
    if (response.error) {
      flash(response.error);
      return;
    }
    const [refreshed] = await Promise.all([refreshMessages(), refreshEvents()]);
    flash(refreshed.error ?? "Message added back to the queue");
  };

  const cancelMessage = async (id: string) => {
    setSelectedId(id);
    const response = await cancelServiceMessage(id);
    if (response.error) {
      flash(response.error);
      return;
    }
    await Promise.all([refreshMessages(), refreshFlows(), refreshEvents()]);
    flash("Queued message cancelled");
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
      await Promise.all([refreshMessages(), refreshFlows()]);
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

  const signOut = async () => {
    const response = await logout();
    // A 401 means the session is already gone on the server, so sign out locally.
    if (response.error && response.status !== 401) {
      flash(response.error);
      return;
    }
    onSignedOut("logout");
  };

  return (
    <div className="min-h-screen bg-(--canvas) font-sans text-(--text)">
      <DashboardHeader
        apiHealth={apiHealth}
        onNewMessage={() => setShowNewMessage(true)}
        onLogout={() => {
          void signOut();
        }}
        onHome={() => setPage("messages")}
      />
      <main className="mx-auto min-h-screen w-full max-w-435 px-6 pb-8 max-[620px]:px-3">
        <section className="mx-auto w-full pt-5">
          <OverviewHeader
            page={page}
            setPage={setPage}
            counts={counts}
            allCount={periodTotal}
            periodDays={periodDays}
            periodLabel={period.label}
            periodStart={periodStart}
            periodEnd={periodEnd}
            setPeriodStart={setPeriodStart}
            setPeriodEnd={setPeriodEnd}
            afterMetrics={<ApiTokenPanel />}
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
                onRunQuery={runQuery}
                onReset={resetFilters}
                onRefresh={refresh}
              />
              <MessageWorkspace
                visibleMessages={visibleMessages}
                total={messagesTotal}
                hasMore={hasMoreMessages}
                loadingMore={loadingMoreMessages}
                onLoadMore={() => {
                  void loadMoreMessages();
                }}
                loading={messagesLoading && visibleMessages.length === 0}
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
                history={historyView}
                viewMode={viewMode}
                setViewMode={setViewMode}
                updatedAt={lastUpdated}
              />
            </>
          ) : (
            <FlowWorkspace
              flows={flows}
              flowsTotal={flowsTotal}
              flowMessagesTotal={flowMessagesTotal}
              hasMoreFlows={hasMoreFlows}
              loadingMoreFlows={loadingMoreFlows}
              onLoadMoreFlows={() => {
                void loadMoreFlows();
              }}
              activeFlow={activeFlow}
              activeSummary={activeSummary}
              flowMessages={flowMessages}
              hasMoreFlowMessages={hasMoreFlowMessages}
              loadingMoreFlowMessages={loadingMoreFlowMessages}
              onLoadMoreFlowMessages={() => {
                void loadMoreFlowMessages();
              }}
              selectedId={selectedId}
              flowSearch={flowSearch}
              setFlowSearch={setFlowSearch}
              flowStatus={flowStatus}
              setFlowStatus={setFlowStatus}
              onResetFilters={() => {
                setFlowSearch("");
                setFlowStatus("all");
              }}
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

const emptyCounts: Record<MessageStatus, number> = {
  queued: 0,
  processing: 0,
  completed: 0,
  failed: 0,
  cancelled: 0,
};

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

export default Dashboard;
