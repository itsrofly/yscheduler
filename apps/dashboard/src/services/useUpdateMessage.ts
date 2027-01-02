import { useCallback, useState } from "react";
import type { ScheduledMessage, ServiceResponse } from "../types";
import { api, parseServiceResponse } from "./config";

export function useUpdateMessage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  const updateMessage = useCallback(
    async (
      id: string,
      payload: Partial<ScheduledMessage>,
    ): Promise<ServiceResponse<ScheduledMessage>> => {
      setLoading(true);
      setError(undefined);
      const response = await parseServiceResponse<ScheduledMessage>(
        await api(`messages/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }),
      );
      if (response.error) setError(response.error);
      setLoading(false);
      return response;
    },
    [],
  );

  return { updateMessage, loading, error };
}
