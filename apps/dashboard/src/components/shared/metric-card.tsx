import type { ReactNode } from "react";

export function MetricCard({
  label,
  value,
  note,
  icon,
  tone,
  onClick,
}: {
  label: string;
  value: string | number;
  note: string;
  icon: ReactNode;
  tone: "amber" | "green" | "red" | "blue" | "muted";
  onClick?: () => void;
}) {
  const colors = {
    amber: ["text-warning bg-(--subtle)", "text-(--muted)"],
    green: ["text-success bg-(--subtle)", "text-(--success)"],
    red: ["text-danger bg-(--subtle)", "text-(--danger)"],
    blue: ["text-info bg-(--subtle)", "text-(--info)"],
    muted: ["text-(--muted) bg-(--subtle)", "text-(--muted)"],
  }[tone];
  return (
    <button
      className="min-w-0 rounded-md border border-(--line) bg-(--panel) px-3.5 pt-3.25 pb-3 text-left transition hover:-translate-y-0.5 hover:border-(--accent) max-[830px]:px-2.5 max-[620px]:px-2.75 max-[620px]:py-2.5"
      onClick={onClick}
    >
      <div className="flex items-center justify-between text-[11px] text-(--muted)">
        <span>{label}</span>
        <span
          className={`grid h-6.75 w-6.75 place-items-center rounded-[5px] ${colors[0]}`}
        >
          {icon}
        </span>
      </div>
      <div className="mt-0.75 font-display text-[25px] font-semibold leading-tight text-(--text) max-[620px]:text-[21px]">
        {value}
      </div>
      <div
        className={`mt-0.5 text-[10px] max-[830px]:min-h-6.25 max-[620px]:min-h-0 max-[620px]:text-[9px] ${colors[1]}`}
      >
        {note}
      </div>
    </button>
  );
}
