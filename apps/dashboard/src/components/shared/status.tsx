import type { MessageStatus } from "../../types";

export function StatusDot({ status }: { status: MessageStatus }) {
  const colors: Record<MessageStatus, string> = {
    queued: "bg-warning",
    processing: "bg-info",
    completed: "bg-success",
    failed: "bg-danger",
    cancelled: "bg-(--muted)",
  };
  return (
    <span
      className={`inline-block h-1.75 w-1.75 shrink-0 rounded-full ${colors[status]}`}
    />
  );
}

export function StatusPill({ status }: { status: MessageStatus }) {
  const colors: Record<MessageStatus, string> = {
    queued: "text-(--warning)",
    processing: "text-(--info)",
    completed: "text-(--success)",
    failed: "text-(--danger)",
    cancelled: "text-(--muted)",
  };
  return (
    <span
      className={`inline-flex w-fit items-center gap-1.5 text-[9px] capitalize ${colors[status]}`}
    >
      <StatusDot status={status} />
      {status}
    </span>
  );
}
