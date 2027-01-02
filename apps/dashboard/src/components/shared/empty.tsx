import type { ReactNode } from "react";

export function Empty({
  icon,
  title,
  detail,
}: {
  icon: ReactNode;
  title: string;
  detail: string;
}) {
  return (
    <div className="flex min-h-41.25 flex-col items-center justify-center gap-2 text-center text-(--muted)">
      <span className="text-(--muted)">{icon}</span>
      <b className="text-[11px] font-medium text-(--text)">{title}</b>
      <span className="max-w-57.5 text-[10px] text-(--muted)">{detail}</span>
    </div>
  );
}
