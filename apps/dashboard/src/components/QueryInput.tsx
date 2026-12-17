import {
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Search } from "lucide-react";
import { applyQuerySuggestion, type QuerySuggestion } from "../query";

type SuggestionGroup = { label: string; suggestions: QuerySuggestion[] };

type Props = {
  query: string;
  onChange: (query: string) => void;
  onSubmit?: () => void;
  placeholder: string;
  ariaLabel: string;
  groups: SuggestionGroup[];
  onSelectSuggestion?: (suggestion: QuerySuggestion) => void;
  children?: ReactNode;
};

export function QueryInput({
  query,
  onChange,
  onSubmit,
  placeholder,
  ariaLabel,
  groups,
  onSelectSuggestion,
  children,
}: Props) {
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(-1);
  const container = useRef<HTMLDivElement>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const suggestions = groups.flatMap((group) => group.suggestions);

  useLayoutEffect(() => {
    if (!textarea.current) return;
    textarea.current.style.height = "34px";
    textarea.current.style.height = `${Math.min(220, Math.max(34, textarea.current.scrollHeight))}px`;
  }, [query]);

  const selectSuggestion = (suggestion: QuerySuggestion) => {
    onChange(applyQuerySuggestion(query, suggestion.value));
    onSelectSuggestion?.(suggestion);
    setOpen(true);
    setHighlighted(-1);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "ArrowDown" && open && suggestions.length) {
      event.preventDefault();
      setHighlighted((index) => (index + 1) % suggestions.length);
    } else if (event.key === "ArrowUp" && open && suggestions.length) {
      event.preventDefault();
      setHighlighted((index) =>
        index <= 0 ? suggestions.length - 1 : index - 1,
      );
    } else if (
      event.key === "Enter" &&
      highlighted >= 0 &&
      suggestions[highlighted]
    ) {
      event.preventDefault();
      selectSuggestion(suggestions[highlighted]);
    } else if (event.key === "Enter") {
      event.preventDefault();
      setOpen(false);
      onSubmit?.();
    } else if (event.key === "Escape") {
      setOpen(false);
      setHighlighted(-1);
    }
  };

  return (
    <div
      ref={container}
      className="relative min-w-0 flex-1"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
          setOpen(false);
      }}
    >
      <div className="flex min-h-8.5 min-w-0 items-stretch gap-2.25 rounded border border-(--line) bg-(--input) px-2.5 text-(--muted) focus-within:border-(--accent)">
        <Search size={16} className="mt-2.25 shrink-0 self-start" />
        <div className="relative min-w-0 flex-1">
          <pre
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden whitespace-pre-wrap wrap-break-word py-2 font-mono text-[11px] leading-3.75 text-(--text)"
          >
            {renderQueryText(query)}
          </pre>
          <textarea
            ref={textarea}
            rows={1}
            className="relative block min-h-8.5 max-h-55 w-full resize-y overflow-y-auto border-0 bg-transparent px-0 py-2 font-mono text-[11px] leading-3.75 text-transparent caret-(--text) outline-none placeholder:text-(--faint) selection:bg-(--info) selection:text-(--inverse) focus-visible:outline-none"
            value={query}
            onChange={(event) => {
              onChange(event.target.value);
              setOpen(true);
              setHighlighted(-1);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={onKeyDown}
            placeholder={placeholder}
            aria-label={ariaLabel}
            aria-expanded={open}
            aria-controls={`${ariaLabel.replace(/\s+/g, "-")}-suggestions`}
            aria-activedescendant={
              highlighted >= 0
                ? `${ariaLabel.replace(/\s+/g, "-")}-option-${highlighted}`
                : undefined
            }
          />
        </div>
      </div>
      {open && (
        <div
          id={`${ariaLabel.replace(/\s+/g, "-")}-suggestions`}
          role="listbox"
          className="absolute top-[calc(100%+5px)] left-0 z-30 max-h-[min(420px,65vh)] w-[min(440px,calc(100vw-48px))] overflow-y-auto rounded border border-(--line) bg-(--raised) py-1 shadow-[0_13px_30px_var(--shadow-color)]"
        >
          {children}
          {groups.map(
            (group) =>
              group.suggestions.length > 0 && (
                <div key={group.label}>
                  <div className="px-2.75 pt-2.25 pb-1.25 font-mono text-[8px] tracking-[.8px] text-(--muted)">
                    {group.label}
                  </div>
                  {group.suggestions.map((suggestion) => {
                    const index = suggestions.indexOf(suggestion);
                    const tone =
                      suggestion.kind === "operator"
                        ? operatorColor(suggestion.value)
                        : "text-(--text-secondary)";
                    return (
                      <button
                        id={`${ariaLabel.replace(/\s+/g, "-")}-option-${index}`}
                        key={`${suggestion.value}-${index}`}
                        type="button"
                        role="option"
                        aria-selected={highlighted === index}
                        className={`flex w-full items-center gap-2.25 px-2.75 py-1.75 text-left ${highlighted === index ? "bg-(--selected)" : "hover:bg-(--hover)"} ${tone}`}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => selectSuggestion(suggestion)}
                      >
                        <code
                          className={`flex-1 font-mono text-[10px] ${suggestion.kind === "operator" ? `font-semibold ${tone}` : "text-(--text)"}`}
                        >
                          {suggestion.value}
                        </code>
                        <span className="text-[9px] text-(--muted)">
                          {suggestion.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ),
          )}
        </div>
      )}
    </div>
  );
}

function renderQueryText(query: string) {
  const parts = query.match(/\s+|\(|\)|!|[^\s()!]+/g) ?? [];
  return parts.map((part, index) => {
    const color = isQueryOperator(part) ? operatorColor(part) : "";
    return (
      <span key={index} className={color}>
        {part}
      </span>
    );
  });
}

function isQueryOperator(token: string) {
  return ["and", "or", "ord", "!", "(", ")"].includes(token.toLowerCase());
}

function operatorColor(operator: string) {
  if (operator === "or" || operator === "ord") return "text-(--warning)";
  if (operator === "!") return "text-(--danger)";
  if (operator === "(" || operator === ")") return "text-(--muted)";
  return "text-(--info)";
}
