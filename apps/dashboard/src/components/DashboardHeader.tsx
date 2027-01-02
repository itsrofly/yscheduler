import { Activity, Hexagon, LogOut, Plus } from "lucide-react";

export function Brand({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      className="flex items-center gap-2.5 text-(--text)"
      aria-label="YScheduler home"
      onClick={onClick}
    >
      <span className="relative grid h-7 w-7 shrink-0 place-items-center text-(--accent)">
        <Hexagon size={20} strokeWidth={2.6} />
        <span className="absolute h-1.25 w-1.25 rounded-full bg-(--accent)" />
      </span>
      <span className="font-display text-[15px] font-bold">
        Y<span className="font-medium text-(--muted)">Scheduler</span>
      </span>
    </button>
  );
}

export function DashboardHeader({
  apiHealth,
  onNewMessage,
  onLogout,
  onHome,
}: {
  apiHealth: "checking" | "healthy" | "unavailable";
  onNewMessage: () => void;
  onLogout: () => void;
  onHome: () => void;
}) {
  return (
    <header className="flex min-h-14.5 items-center justify-between gap-4 border-b border-(--line) bg-(--subtle) px-6 max-[620px]:px-3">
      <Brand onClick={onHome} />
      <div className="flex items-center gap-2">
        <div
          role="status"
          aria-label={`API health: ${apiHealth}`}
          className="flex h-8 items-center gap-2 rounded border border-(--line) px-2.5 text-[10px] text-(--text-secondary)"
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${apiHealth === "healthy" ? "bg-(--success)" : apiHealth === "unavailable" ? "bg-(--danger)" : "bg-(--warning)"}`}
          />
          <Activity size={13} />
          <span className="max-[480px]:hidden">
            {apiHealth === "healthy"
              ? "Healthy"
              : apiHealth === "unavailable"
                ? "Unavailable"
                : "Checking"}
          </span>
        </div>
        <button
          type="button"
          className="flex h-8 items-center gap-1.5 rounded border border-(--line) px-2.5 text-[10px] text-(--text-secondary) hover:bg-(--hover)"
          onClick={onLogout}
        >
          <LogOut size={14} />
          <span className="max-[480px]:hidden">Log out</span>
        </button>
        <button
          type="button"
          className="flex h-8 items-center gap-1.5 rounded border border-(--accent) bg-(--accent) px-3 text-[10px] font-semibold text-(--inverse) hover:bg-(--accent-hover)"
          onClick={onNewMessage}
        >
          <Plus size={14} />
          <span>New message</span>
        </button>
      </div>
    </header>
  );
}
