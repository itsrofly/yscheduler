import type { ReactNode } from "react";

export function DashboardTab({
  selected,
  onClick,
  icon,
  label,
}: {
  selected: boolean;
  onClick: () => void;
  icon: ReactNode;
  label: string;
}) {
  return (
    <button
      role="tab"
      aria-selected={selected}
      className={`relative flex items-center gap-1.75 px-0.75 pb-2.5 text-[11px] ${selected ? 'text-(--text) after:absolute after:right-0 after:-bottom-px after:left-0 after:h-0.5 after:bg-accent after:content-[""]' : "text-(--muted) hover:text-(--text)"}`}
      onClick={onClick}
    >
      {icon}
      {label}
    </button>
  );
}
