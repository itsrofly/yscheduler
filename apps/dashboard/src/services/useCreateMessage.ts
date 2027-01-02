import { useCallback, useState } from "react";
import type {
  CreateMessageRequest,
  MessageId,
  ServiceResponse,
} from "../types";
import { api, parseServiceResponse } from "./config";

export type CreateMessageDraft = CreateMessageRequest;

export function useCreateMessage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  const createMessage = useCallback(
    async (draft: CreateMessageDraft): Promise<ServiceResponse<MessageId>> => {
      setLoading(true);
      setError(undefined);
      const response = await parseServiceResponse<MessageId>(
        await api("messages", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(draft),
        }),
      );
      if (response.error) setError(response.error);
      setLoading(false);
      return response;
    },
    [],
  );

  return { createMessage, loading, error };
}
