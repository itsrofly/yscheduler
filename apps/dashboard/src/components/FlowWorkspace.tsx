import {
  Activity,
  ArrowDown,
  ArrowUp,
  ChevronRight,
  ListFilter,
  RefreshCw,
} from "lucide-react";
import {
  FLOW_SUGGESTION_FIELDS,
  type FlowSummary,
  type MessageStatus,
  type ScheduledMessage,
} from "../types";
import { useGetSuggestions } from "../services/useGetSuggestions";
import { useDebouncedValue } from "../utils/use-debounced-value";
import { relativeTime } from "../utils/message";
import {
  Empty,
  IconButton,
  LoadMoreSentinel,
  MessageRow,
  formatFlowName,
} from "./shared";
import { Dropdown } from "./Dropdown";
import type { DateSort } from "./types";
import {
  getActiveQueryToken,
  parseFieldToken,
  quoteQueryValue,
  queryOperatorSuggestions,
} from "../query";
import { QueryInput } from "./QueryInput";

type Props = {
  /** Flow list for the current search, one page at a time. */
  flows: FlowSummary[];
  /** Flows matching the search across all pages. */
  flowsTotal: number;
  hasMoreFlows: boolean;
  loadingMoreFlows: boolean;
  onLoadMoreFlows: () => void;
  activeFlow?: string;
  /** Summary of the selected flow from GET flows/{queueName}; independent of the list page. */
  activeSummary?: FlowSummary;
  flowMessages: ScheduledMessage[];
  /** Messages in this flow matching the status filter, across all pages. */
  flowMessagesTotal: number;
  hasMoreFlowMessages: boolean;
  loadingMoreFlowMessages: boolean;
  onLoadMoreFlowMessages: () => void;
  selectedId: string;
  flowSearch: string;
  setFlowSearch: (value: string) => void;
  flowStatus: MessageStatus | "all";
  setFlowStatus: (value: MessageStatus | "all") => void;
  onResetFilters: () => void;
  sortBy: DateSort;
  setSortBy: (value: DateSort) => void;
  sortNewest: boolean;
  toggleSort: () => void;
  onSelectFlow: (queueName: string) => void;
  onSelectMessage: (id: string) => void;
  onRefresh: () => void;
  updatedAt: string;
  flash: (message: string) => void;
};

export function FlowWorkspace({
  flows,
  flowsTotal,
  flowMessagesTotal,
  hasMoreFlows,
  loadingMoreFlows,
  onLoadMoreFlows,
  activeFlow,
  activeSummary,
  flowMessages,
  hasMoreFlowMessages,
  loadingMoreFlowMessages,
  onLoadMoreFlowMessages,
  selectedId,
  flowSearch,
  setFlowSearch,
  flowStatus,
  setFlowStatus,
  onResetFilters,
  sortBy,
  setSortBy,
  sortNewest,
  toggleSort,
  onSelectFlow,
  onSelectMessage,
  onRefresh,
  updatedAt,
  flash,
}: Props) {
  const flowToken = getActiveQueryToken(flowSearch);
  // Values come from the flows service. `flow.key` is accepted as an alias of `key`.
  const valueTarget = parseFieldToken(useDebouncedValue(flowToken, 200));
  const valueField = valueTarget
    ? {
        field: valueTarget.field.replace(/^flow\./, ""),
        prefix: valueTarget.prefix,
      }
    : null;
  const serviceField =
    valueField &&
    (FLOW_SUGGESTION_FIELDS as readonly string[]).includes(valueField.field)
      ? valueField.field
      : null;
  const { values: flowValues } = useGetSuggestions(
    "flows",
    serviceField,
    valueField?.prefix ?? "",
  );
  const flowSuggestions = flowToken
    ? [
        {
          label: valueField ? "VALUES" : "FLOW SUGGESTIONS",
          suggestions: valueField
            ? flowValues.map((value) => ({
                value: `${valueField.field}:${quoteQueryValue(value)}`,
                label: valueField.field,
                kind: "value" as const,
              }))
            : ["key", "rate", "period"]
                .filter((name) => name.includes(flowToken.toLowerCase()))
                .map((name) => ({
                  value: `${name}:`,
                  label: name === "key" ? "string" : "number",
                  kind: "field" as const,
                })),
        },
        { label: "OPERATORS", suggestions: queryOperatorSuggestions },
      ]
    : [
        {
          label: "FIELDS",
          suggestions: [
            { value: "key:", label: "string", kind: "field" as const },
            { value: "rate:", label: "number", kind: "field" as const },
            { value: "period:", label: "number", kind: "field" as const },
          ],
        },
        { label: "OPERATORS", suggestions: queryOperatorSuggestions },
      ];

  return (
    <div className="mt-3.5 animate-[enter_.42s_ease_both]">
      <section className="relative z-4 mb-3 rounded-md border border-(--line) bg-(--panel) p-3 max-[620px]:p-2.5">
        <div className="mb-2.25 flex items-center justify-between">
          <div className="flex items-center gap-1.75 text-(--text-secondary)">
            <ListFilter size={15} className="text-(--muted)" />
            <b className="text-[11px] font-semibold text-(--text)">
              Filter flows
            </b>
          </div>
          <button
            type="button"
            className="px-0.5 py-1 text-[10px] text-(--muted) hover:text-(--text)"
            onClick={onResetFilters}
          >
            Reset filters
          </button>
        </div>
        <div className="flex items-stretch gap-2 max-[620px]:flex-wrap">
          <QueryInput
            query={flowSearch}
            onChange={setFlowSearch}
            placeholder="key:orders rate:10 period:1000"
            ariaLabel="Filter flows by key, rate, or period"
            groups={flowSuggestions}
          />
          <button
            type="button"
            className="grid h-8.5 w-8.5 shrink-0 place-items-center rounded border border-(--line) bg-(--raised) text-(--muted) hover:bg-(--hover)"
            title="Refresh flows"
            onClick={onRefresh}
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </section>
      <div className="grid h-[min(70vh,780px)] min-h-126.25 grid-rows-[minmax(0,1fr)] grid-cols-[minmax(250px,.8fr)_minmax(0,1.6fr)] overflow-hidden rounded-md border border-(--line) bg-(--panel) max-[1120px]:grid-cols-[minmax(220px,.72fr)_minmax(0,1.35fr)] max-[830px]:grid-cols-[minmax(205px,.8fr)_minmax(0,1.25fr)] max-[620px]:flex max-[620px]:h-auto max-[620px]:min-h-0 max-[620px]:flex-col">
        <section className="flex min-h-0 min-w-0 flex-col border-r border-line max-[620px]:border-r-0 max-[620px]:border-b">
          <div className="flex min-h-15.25 items-center justify-between border-b border-softline px-3.25 py-2.75">
            <div>
              <h2 className="flex items-center gap-1.75 font-display text-[13px] font-semibold">
                Flows
                <span className="grid h-4.25 min-w-4.75 place-items-center rounded border border-(--line) px-1 font-mono text-[9px] font-normal leading-none text-(--muted)">
                  {flowsTotal}
                </span>
              </h2>
              <p className="mt-1 text-[9px] text-(--muted)">
                Updated {relativeTime(updatedAt)}
              </p>
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-1.5 pb-2 max-[620px]:grid max-[620px]:grid-cols-2">
            {flows.map((flow) => (
              <FlowRow
                key={flow.queueName}
                flow={flow}
                active={activeFlow === flow.queueName}
                onSelect={() => onSelectFlow(flow.queueName)}
              />
            ))}
            {flows.length === 0 && (
              <Empty
                icon={<Activity size={22} />}
                title="No flows found"
                detail="Change the flow search to see other flows."
              />
            )}
            {loadingMoreFlows && (
              <p className="col-span-full px-2 py-2 text-[9px] text-(--muted)">
                Loading more flows…
              </p>
            )}
            <LoadMoreSentinel
              enabled={hasMoreFlows && !loadingMoreFlows}
              onVisible={onLoadMoreFlows}
            />
          </div>
          <div className="flex min-h-9.25 items-center justify-between gap-2 border-t border-softline px-3 text-[9px] text-(--muted)">
            <span>
              Showing {flows.length} of {flowsTotal} flows
            </span>
          </div>
        </section>
        <section className="min-h-0 min-w-0 overflow-y-auto p-4.25 max-[620px]:min-h-105 max-[620px]:overflow-visible max-[620px]:px-3 max-[620px]:py-3.5">
          <div className="flex items-start justify-between gap-3.75">
            <div className="min-w-0">
              <span className="font-mono text-[9px] tracking-[1.05px] text-(--faint)">
                FLOW
              </span>
              <h2 className="mt-1.25 flex min-w-0 items-center gap-0 font-display text-[17px] font-semibold text-(--text) max-[620px]:text-sm">
                <span className="shrink-0">{activeSummary?.flow.key}:</span>
                <button
                  type="button"
                  className="max-w-[min(24rem,calc(100vw-12rem))] truncate text-left font-display text-inherit hover:text-accent"
                  title="Copy flow hash"
                  onClick={() => {
                    if (activeFlow) {
                      void navigator.clipboard?.writeText(activeFlow);
                      flash("Copied flow hash");
                    }
                  }}
                >
                  {activeFlow}
                </button>
              </h2>
            </div>
          </div>
          <div className="mt-4.75 grid grid-cols-4 gap-2 border-y border-softline py-3">
            <FlowStat label="Messages" value={activeSummary?.messages ?? 0} />
            <FlowStat
              label="Queued"
              value={activeSummary?.queued ?? 0}
              tone="text-warning"
            />
            <FlowStat
              label="Completed"
              value={activeSummary?.completed ?? 0}
              tone="text-success"
            />
            <FlowStat
              label="Failed"
              value={activeSummary?.failed ?? 0}
              tone="text-danger"
            />
          </div>
          <div className="mt-3 grid grid-cols-3 gap-3 rounded border border-(--line) bg-(--input) px-3 py-2">
            <div>
              <span className="block text-[9px] text-(--muted)">Key</span>
              <code className="font-mono text-[10px] text-(--string)">
                {activeSummary?.flow.key}
              </code>
            </div>
            <div>
              <span className="block text-[9px] text-(--muted)">Rate</span>
              <b className="text-[10px] text-(--text)">
                {activeSummary?.flow.rate} messages
              </b>
            </div>
            <div>
              <span className="block text-[9px] text-(--muted)">Period</span>
              <b className="text-[10px] text-(--text)">
                {activeSummary?.flow.period} ms
              </b>
            </div>
          </div>
          <div className="my-3.75 mb-1.25 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.25">
              <h3 className="text-[11px] font-semibold text-(--text)">
                Messages
              </h3>
              <span className="text-[9px] text-(--muted)">
                {sortNewest ? "Newest first" : "Oldest first"}
              </span>
            </div>
            <div className="flex flex-wrap gap-0.75">
              <Dropdown
                label="Filter flow messages by status"
                value={flowStatus}
                options={[
                  { value: "all", label: "All status" },
                  { value: "queued", label: "Queued" },
                  { value: "processing", label: "Processing" },
                  { value: "completed", label: "Completed" },
                  { value: "failed", label: "Failed" },
                  { value: "cancelled", label: "Cancelled" },
                ]}
                onChange={setFlowStatus}
                className="h-6.75 w-24"
                align="right"
              />
              <Dropdown
                label="Sort flow messages by"
                value={sortBy}
                options={[
                  { value: "created", label: "Created" },
                  { value: "event", label: "Event date" },
                ]}
                onChange={setSortBy}
                className="h-6.75 w-21.5"
                align="right"
              />
              <IconButton
                compact
                title={sortNewest ? "Newest first" : "Oldest first"}
                onClick={toggleSort}
              >
                {sortNewest ? <ArrowDown size={15} /> : <ArrowUp size={15} />}
              </IconButton>
              <IconButton
                compact
                title="Refresh flow messages"
                onClick={onRefresh}
              >
                <RefreshCw size={14} />
              </IconButton>
            </div>
          </div>
          <div className="overflow-hidden rounded border border-softline">
            {flowMessages.map((message) => (
              <MessageRow
                key={message.id}
                message={message}
                active={selectedId === message.id}
                onClick={() => onSelectMessage(message.id)}
              />
            ))}
            {flowMessages.length === 0 && (
              <Empty
                icon={<Activity size={22} />}
                title="No messages in this status"
                detail="Change the filter to see other messages in this flow."
              />
            )}
          </div>
          {loadingMoreFlowMessages && (
            <p className="mt-2 px-1 text-[9px] text-(--muted)">
              Loading more messages…
            </p>
          )}
          <LoadMoreSentinel
            enabled={hasMoreFlowMessages && !loadingMoreFlowMessages}
            onVisible={onLoadMoreFlowMessages}
          />
          <div className="mt-2 flex min-h-9.25 items-center justify-between gap-2 border-t border-softline px-1 text-[9px] text-(--muted)">
            <span>
              Showing {flowMessages.length} of {flowMessagesTotal} messages
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}

function FlowRow({
  flow,
  active,
  onSelect,
}: {
  flow: FlowSummary;
  active: boolean;
  onSelect: () => void;
}) {
  const { queued, failed } = flow;
  return (
    <button
      className={`flex min-h-14 w-full items-center gap-2.25 rounded p-2 text-left hover:bg-(--hover) max-[620px]:gap-1.5 max-[620px]:p-1.5 ${active ? "bg-(--selected)" : "bg-transparent"}`}
      onClick={onSelect}
    >
      <span className="grid h-7.5 w-7.5 shrink-0 place-items-center rounded-[5px] border border-(--line) bg-(--raised) text-(--accent)">
        <Activity size={16} />
      </span>
      <span className="grid min-w-0 flex-1 gap-1">
        <b className="overflow-hidden text-ellipsis whitespace-nowrap font-mono text-[9px] font-normal text-(--text) max-[620px]:text-[8px]">
          {formatFlowName(flow.flow, flow.queueName)}
        </b>
        <small className="text-[9px] text-(--muted)">
          {flow.messages} messages · {queued} queued
        </small>
      </span>
      {failed > 0 && (
        <span className="rounded border border-(--danger) px-1.25 py-0.75 font-mono text-[8px] text-(--danger) max-[620px]:hidden">
          {failed} failed
        </span>
      )}
      <ChevronRight
        size={15}
        className="shrink-0 text-(--muted) max-[620px]:hidden"
      />
    </button>
  );
}

function FlowStat({
  label,
  value,
  tone = "text-(--text)",
}: {
  label: string;
  value: number;
  tone?: string;
}) {
  return (
    <div className="grid gap-1 border-l border-(--line) pl-2.25 first:border-l-0 first:pl-0 max-[620px]:pl-1.5">
      <span className="text-[9px] text-(--muted)">{label}</span>
      <b className={`font-display text-[17px] font-semibold ${tone}`}>
        {value}
      </b>
    </div>
  );
}
