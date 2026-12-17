import { useState } from "react";
import { Clock3, ListFilter, RefreshCw } from "lucide-react";
import {
  applyQuerySuggestion,
  getActiveQueryToken,
  queryOperatorSuggestions,
  type QuerySuggestion,
} from "../query";
import { QueryInput } from "./QueryInput";
import type { ScheduledMessage } from "../types";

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
  {
    name: "url",
    type: "string",
    examples: ["https://api.acme.io/hooks/orders"],
  },
  { name: "method", type: "enum", examples: ["GET", "POST", "PUT"] },
  { name: "body.version", type: "string", examples: ["v1"] },
  { name: "flow.key", type: "string", examples: ["orders"] },
  { name: "flow.rate", type: "number", examples: ["10"] },
  { name: "flow.period", type: "number", examples: ["1000"] },
  { name: "retry.attempts", type: "number", examples: ["3"] },
  { name: "retry.delay", type: "number", examples: ["5000"] },
  { name: "retry.strategy", type: "enum", examples: ["fixed", "exponential"] },
  { name: "delay", type: "number", examples: ["0"] },
  { name: "created_at", type: "date" },
  { name: "expires_at", type: "date" },
  { name: "events_at", type: "date" },
  { name: "events.data.queue_name", type: "array<string>" },
  { name: "events.data.attempt", type: "array<number>", examples: ["1"] },
  {
    name: "events.data.remaining_attempts",
    type: "array<number>",
    examples: ["0"],
  },
  { name: "events.data.reason", type: "array<string>", examples: ["timeout"] },
  { name: "events.data.status", type: "array<string>", examples: ["200 OK"] },
  {
    name: "events.data.response",
    type: "array<string>",
    examples: ["received"],
  },
];

type Props = {
  query: string;
  setQuery: (query: string) => void;
  queryHistory: string[];
  messages: ScheduledMessage[];
  onRunQuery: () => void;
  onReset: () => void;
  onRefresh: () => void;
};

export function MessageFilters({
  query,
  setQuery,
  queryHistory,
  messages,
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
  const queueNames = Array.from(
    new Set(
      messages.flatMap((message) =>
        message.events.flatMap((event) =>
          event.type === "queued" || event.type === "retry"
            ? [event.data.queue_name]
            : [],
        ),
      ),
    ),
  );
  const messageIds = messages.map((message) => message.id);
  const fieldSuggestions = getFieldSuggestions(
    activeToken,
    queueNames,
    messageIds,
  );
  const suggestions: { label: string; suggestions: QuerySuggestion[] }[] =
    activeToken
      ? activeDateField
        ? []
        : [
            {
              label: "FIELD SUGGESTIONS",
              suggestions: activeDateField ? [] : fieldSuggestions,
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

function getFieldSuggestions(
  query: string,
  queueNames: string[],
  messageIds: string[],
): QuerySuggestion[] {
  const [fieldName, ...valueParts] = query.toLowerCase().split(":");
  const valuePrefix = valueParts.join(":");
  return fields.flatMap<QuerySuggestion>((field) => {
    if (valueParts.length === 0)
      return field.name.includes(fieldName)
        ? [{ value: `${field.name}:`, label: field.type, kind: "field" }]
        : [];
    if (field.name !== fieldName || isDateField(field)) return [];
    const examples =
      field.name === "events.data.queue_name"
        ? queueNames
        : field.name === "_id"
          ? messageIds
          : (field.examples ?? []);
    const values = examples.filter((example) =>
      example.toLowerCase().includes(valuePrefix),
    );
    return values.map((example) => ({
      value: `${field.name}:${example}`,
      label: "value",
      kind: "value",
    }));
  });
}

function isDateField(field: QueryField) {
  return field.type === "date" || field.type === "array<date>";
}
