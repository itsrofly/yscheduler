import { Check } from "lucide-react";

export function Toast({
  message,
  onDismiss,
}: {
  message: string;
  onDismiss: () => void;
}) {
  return (
    <div
      role="status"
      className="fixed right-5.5 bottom-5 z-50 flex max-w-[min(420px,calc(100vw-30px))] animate-[toast-in_.18s_ease-out_both] items-center gap-2.25 rounded border border-(--accent) bg-(--raised) px-3 py-2.75 text-[11px] text-(--text) shadow-[0_12px_30px_var(--shadow-color)]"
    >
      <Check size={15} className="text-accent" />
      {message}
      <button
        className="ml-1.25 grid h-5 w-5 place-items-center text-(--muted)"
        onClick={onDismiss}
        title="Dismiss"
      >
        <span aria-hidden="true">×</span>
      </button>
    </div>
  );
}
