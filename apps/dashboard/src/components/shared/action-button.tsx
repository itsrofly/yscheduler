import type { ReactNode } from "react";

export function ActionButton({
  tone,
  children,
  onClick,
}: {
  tone: "danger" | "retry";
  children: ReactNode;
  onClick: () => void;
}) {
  const color =
    tone === "danger"
      ? "border-(--danger) text-(--danger) hover:bg-(--selected)"
      : "border-(--success) text-(--success) hover:bg-(--selected)";
  return (
    <button
      className={`flex h-7 items-center gap-1.5 rounded border bg-transparent px-2 text-[9px] ${color}`}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
