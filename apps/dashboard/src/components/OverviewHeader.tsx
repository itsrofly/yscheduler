import type { ReactNode } from "react";
import { Activity, CircleAlert, Layers3, Send, X } from "lucide-react";
import type { MessageStatus } from "../types";
import type { Page } from "./types";
import { DashboardTab, MetricCard } from "./shared";

type Props = {
  page: Page;
  setPage: (page: Page) => void;
  counts: Record<MessageStatus, number>;
  allCount: number;
  periodDays: number | null;
  periodLabel: string;
  periodStart: string;
  periodEnd: string;
  setPeriodStart: (value: string) => void;
  setPeriodEnd: (value: string) => void;
  onEventTypeClick: (
    eventType: "all" | "completed" | "failed" | "cancelled",
  ) => void;
  /** Rendered between the metric cards and the Messages/Flows tabs. */
  afterMetrics?: ReactNode;
};

export function OverviewHeader({
  page,
  setPage,
  counts,
  allCount,
  periodDays,
  periodLabel,
  periodStart,
  periodEnd,
  setPeriodStart,
  setPeriodEnd,
  onEventTypeClick,
  afterMetrics,
}: Props) {
  return (
    <>
      <div className="mb-4 flex animate-[enter_.36s_ease_both] flex-wrap items-center justify-between gap-3">
        <div className="grid gap-0.5">
          <span className="font-mono text-[9px] tracking-[.8px] text-(--muted)">
            {periodDays === null
              ? periodLabel === "All time"
                ? "ALL TIME"
                : "DATE RANGE"
              : `LAST ${periodDays} ${periodDays === 1 ? "DAY" : "DAYS"}`}
          </span>
          <span className="text-[9px] text-(--faint)">{periodLabel}</span>
        </div>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5 text-[9px] text-(--muted)">
            From
            <input
              type="datetime-local"
              value={periodStart}
              max={periodEnd}
              onChange={(event) => setPeriodStart(event.target.value)}
              className="h-8 rounded border border-(--line) bg-(--input) px-2 text-[10px] text-(--text) scheme-dark"
            />
          </label>
          <label className="flex items-center gap-1.5 text-[9px] text-(--muted)">
            To
            <input
              type="datetime-local"
              value={periodEnd}
              min={periodStart}
              onChange={(event) => setPeriodEnd(event.target.value)}
              className="h-8 rounded border border-(--line) bg-(--input) px-2 text-[10px] text-(--text) scheme-dark"
            />
          </label>
        </div>
      </div>
      <div className="mb-6 grid animate-[enter_.4s_.04s_ease_both] grid-cols-4 gap-2 max-[1120px]:grid-cols-2 max-[830px]:gap-1.75">
        <MetricCard
          label="All"
          value={allCount}
          note="In this period"
          icon={<Layers3 size={17} />}
          tone="blue"
          onClick={() => onEventTypeClick("all")}
        />
        <MetricCard
          label="Canceled"
          value={counts.cancelled}
          note="In this period"
          icon={<X size={17} />}
          tone="muted"
          onClick={() => onEventTypeClick("cancelled")}
        />
        <MetricCard
          label="Failed"
          value={counts.failed}
          note="In this period"
          icon={<CircleAlert size={17} />}
          tone="red"
          onClick={() => onEventTypeClick("failed")}
        />
        <MetricCard
          label="Delivered"
          value={counts.completed}
          note="In this period"
          icon={<Send size={17} />}
          tone="green"
          onClick={() => onEventTypeClick("completed")}
        />
      </div>
      {afterMetrics && <div className="mb-5">{afterMetrics}</div>}
      <div
        className="mt-1 flex h-10.75 gap-5 border-b border-softline"
        role="tablist"
        aria-label="Control room views"
      >
        <DashboardTab
          selected={page === "messages"}
          onClick={() => setPage("messages")}
          icon={<Layers3 size={15} />}
          label="Messages"
        />
        <DashboardTab
          selected={page === "flows"}
          onClick={() => setPage("flows")}
          icon={<Activity size={15} />}
          label="Flows"
        />
      </div>
    </>
  );
}
