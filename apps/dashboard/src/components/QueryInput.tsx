import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Search } from 'lucide-react';
import { applyQuerySuggestion, type QuerySuggestion } from '../query';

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

export function QueryInput({ query, onChange, onSubmit, placeholder, ariaLabel, groups, onSelectSuggestion, children }: Props) {
    const [open, setOpen] = useState(false);
    const [highlighted, setHighlighted] = useState(-1);
    const container = useRef<HTMLDivElement>(null);
    const textarea = useRef<HTMLTextAreaElement>(null);
    const suggestions = groups.flatMap((group) => group.suggestions);

    useLayoutEffect(() => {
        if (!textarea.current) return;
        textarea.current.style.height = '34px';
        textarea.current.style.height = `${Math.min(220, Math.max(34, textarea.current.scrollHeight))}px`;
    }, [query]);

    const selectSuggestion = (suggestion: QuerySuggestion) => {
        onChange(applyQuerySuggestion(query, suggestion.value));
        onSelectSuggestion?.(suggestion);
        setOpen(true);
        setHighlighted(-1);
    };

    const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
        if (event.key === 'ArrowDown' && open && suggestions.length) {
            event.preventDefault();
            setHighlighted((index) => (index + 1) % suggestions.length);
        } else if (event.key === 'ArrowUp' && open && suggestions.length) {
            event.preventDefault();
            setHighlighted((index) => index <= 0 ? suggestions.length - 1 : index - 1);
        } else if (event.key === 'Enter' && highlighted >= 0 && suggestions[highlighted]) {
            event.preventDefault();
            selectSuggestion(suggestions[highlighted]);
        } else if (event.key === 'Enter') {
            event.preventDefault();
            setOpen(false);
            onSubmit?.();
        } else if (event.key === 'Escape') {
            setOpen(false);
            setHighlighted(-1);
        }
    };

    return <div ref={container} className="relative min-w-0 flex-1" onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
    }}>
        <div className="flex min-h-[34px] min-w-0 items-stretch gap-[9px] rounded border border-[var(--line)] bg-[var(--input)] px-[10px] text-[var(--muted)] focus-within:border-[var(--accent)]">
            <Search size={16} className="mt-[9px] shrink-0 self-start" />
            <div className="relative min-w-0 flex-1">
                <pre aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden whitespace-pre-wrap break-words py-[8px] font-mono text-[11px] leading-[15px]">{renderQueryText(query)}</pre>
                <textarea ref={textarea} rows={1} className="relative block min-h-[34px] max-h-[220px] w-full resize-y overflow-y-auto border-0 bg-transparent px-0 py-[8px] font-mono text-[11px] leading-[15px] text-transparent caret-[var(--text)] outline-none placeholder:text-[var(--faint)] selection:bg-[var(--selected)] selection:text-transparent focus-visible:outline-none" value={query} onChange={(event) => { onChange(event.target.value); setOpen(true); setHighlighted(-1); }} onFocus={() => setOpen(true)} onKeyDown={onKeyDown} placeholder={placeholder} aria-label={ariaLabel} aria-expanded={open} aria-controls={`${ariaLabel.replace(/\s+/g, '-')}-suggestions`} aria-activedescendant={highlighted >= 0 ? `${ariaLabel.replace(/\s+/g, '-')}-option-${highlighted}` : undefined} />
            </div>
        </div>
        {open && <div id={`${ariaLabel.replace(/\s+/g, '-')}-suggestions`} role="listbox" className="absolute top-[calc(100%+5px)] left-0 z-[30] max-h-[min(420px,65vh)] w-[min(440px,calc(100vw-48px))] overflow-y-auto rounded border border-[var(--line)] bg-[var(--raised)] py-1 shadow-[0_13px_30px_var(--shadow-color)]">
            {children}{groups.map((group) => group.suggestions.length > 0 && <div key={group.label}>
                <div className="px-[11px] pt-[9px] pb-[5px] font-mono text-[8px] tracking-[.8px] text-[var(--muted)]">{group.label}</div>
                {group.suggestions.map((suggestion) => {
                    const index = suggestions.indexOf(suggestion);
                    const tone = suggestion.kind === 'operator' ? operatorColor(suggestion.value) : 'text-[var(--text-secondary)]';
                    return <button id={`${ariaLabel.replace(/\s+/g, '-')}-option-${index}`} key={`${suggestion.value}-${index}`} type="button" role="option" aria-selected={highlighted === index} className={`flex w-full items-center gap-[9px] px-[11px] py-[7px] text-left ${highlighted === index ? 'bg-[var(--selected)]' : 'hover:bg-[var(--hover)]'} ${tone}`} onMouseDown={(event) => event.preventDefault()} onClick={() => selectSuggestion(suggestion)}><code className={`flex-1 font-mono text-[10px] ${suggestion.kind === 'operator' ? `font-semibold ${tone}` : 'text-[var(--text)]'}`}>{suggestion.value}</code><span className="text-[9px] text-[var(--muted)]">{suggestion.label}</span></button>;
                })}
            </div>)}
        </div>}
    </div>;
}

function renderQueryText(query: string) {
    const parts = query.match(/\s+|\(|\)|!|[^\s()!]+/g) ?? [];
    return parts.map((part, index) => {
        const color = isQueryOperator(part) ? operatorColor(part) : '';
        return <span key={index} className={color}>{part}</span>;
    });
}

function isQueryOperator(token: string) {
    return ['and', 'or', 'ord', '!', '(', ')'].includes(token.toLowerCase());
}

function operatorColor(operator: string) {
    if (operator === 'or' || operator === 'ord') return 'text-[var(--warning)]';
    if (operator === '!') return 'text-[var(--danger)]';
    if (operator === '(' || operator === ')') return 'text-[var(--muted)]';
    return 'text-[var(--info)]';
}