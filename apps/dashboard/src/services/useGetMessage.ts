import { useCallback, useState } from "react";
import type { ScheduledMessage, ServiceResponse } from "../types";
import { api, parseServiceResponse } from "./config";

export function useGetMessage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  const getMessage = useCallback(
    async (id: string): Promise<ServiceResponse<ScheduledMessage>> => {
      setLoading(true);
      setError(undefined);
      try {
        const response = await parseServiceResponse<ScheduledMessage>(
          await api(`messages/${id}`, { method: "GET" }),
        );
        if (response.error) setError(response.error);
        return response;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  return { getMessage, loading, error };
}
