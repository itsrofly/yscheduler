import type { ReactNode } from "react";

export function IconButton({
  children,
  title,
  disabled,
  onClick,
  compact = false,
}: {
  children: ReactNode;
  title: string;
  disabled?: boolean;
  onClick: () => void;
  compact?: boolean;
}) {
  return (
    <button
      className={`grid shrink-0 place-items-center rounded-[5px] text-(--muted) hover:border hover:border-line hover:bg-(--hover) hover:text-(--text) ${compact ? "h-6.75 w-6.75" : "h-7.5 w-7.5"}`}
      title={title}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
