import { useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export type DropdownOption<T extends string> = {
  value: T;
  label: string;
};

type Props<T extends string> = {
  label: string;
  value: T;
  options: DropdownOption<T>[];
  onChange: (value: T) => void;
  className: string;
  align?: "left" | "right";
};

export function Dropdown<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
  align = "left",
}: Props<T>) {
  const [open, setOpen] = useState(false);
  const selected =
    options.find((option) => option.value === value) ?? options[0];

  return (
    <div
      className={`relative ${open ? "z-30" : ""} ${className}`}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
          setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") setOpen(false);
        if (event.key === "ArrowDown") setOpen(true);
      }}
    >
      <button
        type="button"
        className="flex h-full w-full items-center justify-between gap-2 rounded border border-(--line) bg-(--input) px-2.25 text-left text-[10px] text-(--text-secondary) hover:border-(--accent)"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span className="overflow-hidden text-ellipsis whitespace-nowrap">
          {selected?.label}
        </span>
        <ChevronDown size={13} className="shrink-0 text-(--muted)" />
      </button>
      {open && (
        <div
          role="listbox"
          aria-label={label}
          className={`absolute top-[calc(100%+5px)] z-40 max-h-64 min-w-full overflow-y-auto rounded border border-(--line) bg-(--raised) py-1 shadow-[0_13px_30px_var(--shadow-color)] ${align === "right" ? "right-0" : "left-0"}`}
        >
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={value === option.value}
              className={`flex w-full items-center gap-2.25 whitespace-nowrap px-2.75 py-1.75 text-left text-[10px] hover:bg-(--hover) ${value === option.value ? "bg-(--selected) text-(--text)" : "text-(--muted)"}`}
              onClick={() => {
                onChange(option.value);
                setOpen(false);
              }}
            >
              <span className="min-w-3">
                {value === option.value && (
                  <Check size={12} className="text-accent" />
                )}
              </span>
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
