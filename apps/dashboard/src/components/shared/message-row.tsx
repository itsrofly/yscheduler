import type { ScheduledMessage } from "../../types";
import {
  getLatestMessageStatus,
  getQueueName,
  relativeTime,
} from "../../utils/message";
import { StatusPill } from "./status";

export function formatFlowName(
  flow: ScheduledMessage["flow"],
  queueName?: string,
) {
  if (!flow) return "";
  return `${flow.key}:${queueName ?? ""}`;
}

export function MessageRow({
  message,
  active,
  onClick,
}: {
  message: ScheduledMessage;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      className={`block w-full border-b border-(--line) px-3.25 pt-2.75 pb-2.5 text-left transition-colors hover:bg-(--hover) max-[620px]:min-w-0 max-[620px]:border-r max-[620px]:border-(--line) even:max-[620px]:border-r-0 ${active ? "bg-(--selected) shadow-[inset_2px_0_var(--accent)]" : "bg-transparent"}`}
      onClick={onClick}
    >
      <div className="flex items-center justify-between">
        <StatusPill status={getLatestMessageStatus(message)} />
        <span className="font-mono text-[9px] text-(--muted)">
          {relativeTime(message.createdAt)}
        </span>
      </div>
      <div className="mt-1.75 overflow-hidden text-ellipsis whitespace-nowrap font-mono text-[10px] text-(--text)">
        {message.url.replace(/^https:\/\//, "")}
      </div>
      <div className="mt-1.75 flex items-center gap-1.75">
        <span className="rounded-[3px] border border-(--line) px-1 py-0.5 font-mono text-[8px] text-(--success)">
          {message.method}
        </span>
        <span className="overflow-hidden text-ellipsis whitespace-nowrap font-mono text-[9px] text-(--muted)">
          {formatFlowName(message.flow, getQueueName(message))}
        </span>
      </div>
      <div className="mt-1.5 font-mono text-[8px] text-(--muted)">
        {message.id}
      </div>
    </button>
  );
}
