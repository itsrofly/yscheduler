import { useId, useState, type KeyboardEvent } from "react";

type ComboboxProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
  placeholder?: string;
  title?: string;
  /**
   * For comma-separated fields: suggestions match only the segment being typed, and picking one
   * replaces just that segment.
   */
  separator?: string;
};

/**
 * Text input with its own suggestion list. Options are filtered by what has been typed so far
 * and can be picked with the mouse or the keyboard.
 */
export function Combobox({
  label,
  value,
  onChange,
  options,
  placeholder,
  title,
  separator,
}: ComboboxProps) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const listId = useId();

  const segmentStart = separator ? value.lastIndexOf(separator) + 1 : 0;
  const segment = value.slice(segmentStart);
  const leadingSpace = /^\s*/.exec(segment)?.[0] ?? "";
  const query = segment.trimStart().toLowerCase();
  const matches = options.filter(
    (option) =>
      option.toLowerCase().includes(query) && option.toLowerCase() !== query,
  );
  const visible = open && matches.length > 0;
  const current = Math.min(activeIndex, matches.length - 1);

  const select = (option: string) => {
    onChange(`${value.slice(0, segmentStart)}${leadingSpace}${option}`);
    setOpen(false);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!visible) {
        setOpen(true);
        return;
      }
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActiveIndex((current + step + matches.length) % matches.length);
    } else if (event.key === "Enter" && visible) {
      event.preventDefault();
      select(matches[current]);
    } else if (event.key === "Escape" && visible) {
      event.preventDefault();
      setOpen(false);
    }
  };

  return (
    <div className="relative min-w-0">
      <input
        role="combobox"
        aria-label={label}
        aria-autocomplete="list"
        aria-expanded={visible}
        aria-controls={listId}
        aria-activedescendant={visible ? `${listId}-${current}` : undefined}
        autoComplete="off"
        value={value}
        placeholder={placeholder}
        title={title}
        onChange={(event) => {
          onChange(event.target.value);
          setActiveIndex(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={handleKeyDown}
        className="h-8 w-full min-w-0 rounded border border-(--line) bg-(--input) px-2 text-[10px] text-(--text) outline-none focus:border-(--accent)"
      />
      {visible && (
        <ul
          id={listId}
          role="listbox"
          aria-label={label}
          className="absolute left-0 right-0 top-[calc(100%+4px)] z-40 max-h-48 overflow-y-auto rounded border border-(--line) bg-(--raised) py-1 shadow-[0_13px_30px_var(--shadow-color)]"
        >
          {matches.map((option, index) => (
            <li
              key={option}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === current}
              // mousedown instead of click so the input keeps focus and onBlur does not close the list first
              onMouseDown={(event) => {
                event.preventDefault();
                select(option);
              }}
              onMouseEnter={() => setActiveIndex(index)}
              className={`cursor-pointer whitespace-nowrap px-2.5 py-1.5 font-mono text-[10px] ${index === current ? "bg-(--hover) text-(--text)" : "text-(--muted)"}`}
            >
              {option}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
