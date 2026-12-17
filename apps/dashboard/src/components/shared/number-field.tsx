import { ChevronDown, ChevronUp } from "lucide-react";

type NumberFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
  disabled?: boolean;
};

/**
 * Whole-number input with our own stepper. Only digits are accepted, so the value is always a
 * non-negative integer string (or empty when the field is optional).
 */
export function NumberField({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  placeholder,
  disabled = false,
}: NumberFieldProps) {
  const clamp = (number: number) => {
    let result = number;
    if (min !== undefined) result = Math.max(min, result);
    if (max !== undefined) result = Math.min(max, result);
    return result;
  };

  const nudge = (direction: 1 | -1) => {
    const current = value.trim() === "" ? (min ?? 0) : Number(value);
    onChange(String(clamp(current + direction * step)));
  };

  return (
    <div
      className={`flex h-8 items-stretch overflow-hidden rounded border border-(--line) bg-(--input) focus-within:border-(--accent) ${disabled ? "opacity-50" : ""}`}
    >
      <input
        type="text"
        inputMode="numeric"
        aria-label={label}
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(event) => {
          if (/^\d*$/.test(event.target.value)) onChange(event.target.value);
        }}
        onBlur={() => {
          if (value.trim() !== "") onChange(String(clamp(Number(value))));
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowUp") {
            event.preventDefault();
            nudge(1);
          }
          if (event.key === "ArrowDown") {
            event.preventDefault();
            nudge(-1);
          }
        }}
        className="min-w-0 flex-1 bg-transparent px-2 text-[10px] text-(--text) outline-none placeholder:text-(--faint) disabled:cursor-not-allowed"
      />
      <div className="flex w-5 flex-col border-l border-(--line)">
        <button
          type="button"
          tabIndex={-1}
          aria-label={`Increase ${label}`}
          disabled={disabled}
          className="grid flex-1 place-items-center text-(--muted) hover:bg-(--hover) hover:text-(--text) disabled:cursor-not-allowed"
          onClick={() => nudge(1)}
        >
          <ChevronUp size={11} />
        </button>
        <button
          type="button"
          tabIndex={-1}
          aria-label={`Decrease ${label}`}
          disabled={disabled}
          className="grid flex-1 place-items-center border-t border-(--line) text-(--muted) hover:bg-(--hover) hover:text-(--text) disabled:cursor-not-allowed"
          onClick={() => nudge(-1)}
        >
          <ChevronDown size={11} />
        </button>
      </div>
    </div>
  );
}
