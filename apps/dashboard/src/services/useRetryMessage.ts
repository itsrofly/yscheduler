import { useCallback, useState } from "react";
import type { ScheduledMessage, ServiceResponse } from "../types";
import { api, parseServiceResponse } from "./config";

export function useRetryMessage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  const retryMessage = useCallback(
    async (id: string): Promise<ServiceResponse<ScheduledMessage>> => {
      setLoading(true);
      setError(undefined);
      const response = await parseServiceResponse<ScheduledMessage>(
        await api(`messages/${id}/retry`, { method: "POST" }),
      );
      if (response.error) setError(response.error);
      setLoading(false);
      return response;
    },
    [],
  );

  return { retryMessage, loading, error };
}
