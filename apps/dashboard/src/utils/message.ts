import type {
  MessageEventType,
  MessageStatus,
  ScheduledMessage,
} from "../types";

export const getQueueName = (message: ScheduledMessage) => message.queueName;

/** Status implied by the newest event. The list payload carries only that event, never the full history. */
export function getLatestMessageStatus(
  message: ScheduledMessage,
): MessageStatus {
  return eventStatus(message.latestEvent.type);
}

export function eventStatus(type: MessageEventType): MessageStatus {
  switch (type) {
    case "queued":
    case "retry":
      return "queued";
    case "processing":
      return "processing";
    case "failed":
    case "uncaught_failure":
      return "failed";
    case "completed":
      return "completed";
    case "canceled":
      return "cancelled";
  }
}

export const relativeTime = (date: string) => {
  const seconds = Math.max(
    0,
    Math.floor((Date.now() - new Date(date).getTime()) / 1000),
  );
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  return `${Math.floor(seconds / 3600)}h ago`;
};

export const fullTime = (date: string) =>
  new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(date));
