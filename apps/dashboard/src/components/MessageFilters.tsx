import { useState } from "react";
import { Clock3, ListFilter, RefreshCw } from "lucide-react";
import {
  applyQuerySuggestion,
  getActiveQueryToken,
  parseFieldToken,
  quoteQueryValue,
  queryOperatorSuggestions,
  type QuerySuggestion,
} from "../query";
import { QueryInput } from "./QueryInput";
import { MESSAGE_SUGGESTION_FIELDS } from "../types";
import { useGetSuggestions } from "../services/useGetSuggestions";
import { useDebouncedValue } from "../utils/use-debounced-value";

type QueryField = { name: string; type: string; examples?: string[] };

const fields: QueryField[] = [
  {
    name: "events.latest_type",
    type: "enum",
    examples: ["queued", "processing", "failed", "completed", "canceled"],
  },
  {
    name: "events.type",
    type: "array<enum>",
    examples: [
      "queued",
      "processing",
      "failed",
      "completed",
      "uncaught_failure",
      "retry",
      "canceled",
    ],
  },
  { name: "_id", type: "ObjectId" },
  { name: "url", type: "string" },
  { name: "method", type: "enum", examples: ["GET", "POST", "PUT"] },
  { name: "body.version", type: "string" },
  { name: "headers.version", type: "string" },
  { name: "flow.key", type: "string" },
  { name: "flow.rate", type: "number" },
  { name: "flow.period", type: "number" },
  { name: "retry.attempts", type: "number" },
  { name: "retry.delay", type: "number" },
  { name: "retry.strategy", type: "enum", examples: ["fixed", "exponential"] },
  { name: "delay", type: "number" },
  { name: "created_at", type: "date" },
  { name: "expires_at", type: "date" },
  { name: "events_at", type: "date" },
  { name: "events.data.queue_name", type: "array<string>" },
  { name: "events.data.attempt", type: "array<number>" },
  { name: "events.data.remaining_attempts", type: "array<number>" },
  { name: "events.data.reason", type: "array<string>" },
  { name: "events.data.status", type: "array<string>" },
  { name: "events.data.response", type: "array<string>" },
];

type Props = {
  query: string;
  setQuery: (query: string) => void;
  queryHistory: string[];
  onRunQuery: () => void;
  onReset: () => void;
  onRefresh: () => void;
};

export function MessageFilters({
  query,
  setQuery,
  queryHistory,
  onRunQuery,
  onReset,
  onRefresh,
}: Props) {
  const [rangeStart, setRangeStart] = useState("");
  const [rangeEnd, setRangeEnd] = useState("");
  const activeToken = getActiveQueryToken(query);
  const activeDateField = fields.find(
    (field) =>
      isDateField(field) &&
      activeToken.toLowerCase().startsWith(`${field.name}:`),
  );
  // Values come from the service, debounced so typing does not send a request per key.
  const valueTarget = parseFieldToken(useDebouncedValue(activeToken, 200));
  const valueField =
    valueTarget && valueTarget.field.length > 0 ? valueTarget : null;
  const fixedValues = valueField
    ? fields.find((field) => field.name === valueField.field)?.examples
    : undefined;
  const serviceField =
    valueField &&
    !fixedValues &&
    (MESSAGE_SUGGESTION_FIELDS as readonly string[]).includes(valueField.field)
      ? valueField.field
      : null;
  const { values: serviceValues } = useGetSuggestions(
    "messages",
    serviceField,
    valueField?.prefix ?? "",
  );
  const valueSuggestions: QuerySuggestion[] = valueField
    ? (fixedValues ?? serviceValues)
        .filter((value) =>
          fixedValues
            ? value.toLowerCase().includes(valueField.prefix.toLowerCase())
            : true,
        )
        .map((value) => ({
          value: `${valueField.field}:${quoteQueryValue(value)}`,
          label: valueField.field,
          kind: "value" as const,
        }))
    : [];
  const suggestions: { label: string; suggestions: QuerySuggestion[] }[] =
    activeToken
      ? activeDateField
        ? []
        : [
            {
              label: parseFieldToken(activeToken)
                ? "VALUES"
                : "FIELD SUGGESTIONS",
              suggestions: parseFieldToken(activeToken)
                ? valueSuggestions
                : getFieldNameSuggestions(activeToken),
            },
            { label: "OPERATORS", suggestions: queryOperatorSuggestions },
          ]
      : [
          ...(queryHistory.length
            ? [
                {
                  label: "RECENT QUERIES",
                  suggestions: queryHistory.map((value) => ({
                    value,
                    label: "recent",
                    kind: "recent" as const,
                  })),
                },
              ]
            : []),
          {
            label: "FIELDS",
            suggestions: fields.map((field) => ({
              value: `${field.name}:`,
              label: field.type,
              kind: "field" as const,
            })),
          },
          { label: "OPERATORS", suggestions: queryOperatorSuggestions },
        ];

  const selectSuggestion = (suggestion: QuerySuggestion) => {
    if (
      suggestion.kind === "field" &&
      fields.some(
        (field) => isDateField(field) && suggestion.value === `${field.name}:`,
      )
    ) {
      setRangeStart("");
      setRangeEnd("");
    }
  };

  const applyDateRange = () => {
    const fieldName = activeDateField?.name;
    if (!fieldName) return;
    setQuery(
      applyQuerySuggestion(
        query,
        `${fieldName}:${rangeStart || "*"}..${rangeEnd || "*"}`,
      ),
    );
  };

  return (
    <section className="relative z-4 my-3 mb-3 rounded-md border border-(--line) bg-(--panel) p-3 max-[620px]:p-2.5">
      <div className="mb-2.25 flex items-center justify-between">
        <div className="flex items-center gap-1.75 text-(--text-secondary)">
          <ListFilter size={15} className="text-(--muted)" />
          <b className="text-[11px] font-semibold text-(--text)">
            Filter messages
          </b>
        </div>
        <button
          className="px-0.5 py-1 text-[10px] text-(--muted) hover:text-(--text)"
          onClick={onReset}
        >
          Reset filters
        </button>
      </div>
      <div className="flex items-center gap-2 max-[620px]:flex-wrap max-[620px]:gap-1.5">
        <QueryInput
          query={query}
          onChange={setQuery}
          onSubmit={onRunQuery}
          placeholder="events.latest_type:failed and method:POST"
          ariaLabel="Search messages"
          groups={suggestions}
          onSelectSuggestion={selectSuggestion}
        >
          {activeDateField && (
            <>
              <div className="px-2.75 pt-2.25 pb-1.25 font-mono text-[8px] tracking-[.8px] text-(--muted)">
                DATE RANGE
              </div>
              <DateRangeEditor
                start={rangeStart}
                end={rangeEnd}
                setStart={setRangeStart}
                setEnd={setRangeEnd}
                onApply={applyDateRange}
              />
            </>
          )}
        </QueryInput>
        <button
          type="button"
          className="grid h-8.5 w-8.5 shrink-0 place-items-center rounded border border-(--line) bg-(--raised) text-(--muted) hover:bg-(--hover)"
          title="Refresh messages"
          onClick={onRefresh}
        >
          <RefreshCw size={14} />
        </button>
      </div>
    </section>
  );
}

function DateRangeEditor({
  start,
  end,
  setStart,
  setEnd,
  onApply,
}: {
  start: string;
  end: string;
  setStart: (value: string) => void;
  setEnd: (value: string) => void;
  onApply: () => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2 px-2.75 pb-3 max-[420px]:grid-cols-1">
      <label className="grid gap-1 text-[9px] text-(--muted)">
        From
        <input
          type="datetime-local"
          value={start}
          onChange={(event) => setStart(event.target.value)}
          className="h-8 rounded border border-(--line) bg-(--input) px-2 text-[10px] text-(--text) scheme-dark"
        />
      </label>
      <label className="grid gap-1 text-[9px] text-(--muted)">
        To
        <input
          type="datetime-local"
          value={end}
          onChange={(event) => setEnd(event.target.value)}
          className="h-8 rounded border border-(--line) bg-(--input) px-2 text-[10px] text-(--text) scheme-dark"
        />
      </label>
      <button
        type="button"
        className="col-span-2 h-8 rounded border border-(--line) bg-(--raised) text-[10px] text-(--text) hover:bg-(--hover) max-[420px]:col-span-1"
        onClick={onApply}
      >
        Apply range
      </button>
    </div>
  );
}

function getFieldNameSuggestions(token: string): QuerySuggestion[] {
  return fields
    .filter((field) => field.name.includes(token.toLowerCase()))
    .map((field) => ({
      value: `${field.name}:`,
      label: field.type,
      kind: "field" as const,
    }));
}

function isDateField(field: QueryField) {
  return field.type === "date" || field.type === "array<date>";
}
