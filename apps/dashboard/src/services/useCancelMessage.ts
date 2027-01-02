import { useCallback, useState } from "react";
import type { ServiceResponse } from "../types";
import { api, parseServiceResponse } from "./config";

export function useCancelMessage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  const cancelMessage = useCallback(
    async (id: string): Promise<ServiceResponse<null>> => {
      setLoading(true);
      setError(undefined);
      const response = await parseServiceResponse<null>(
        await api(`messages/${id}`, { method: "DELETE" }),
      );
      if (response.error) setError(response.error);
      setLoading(false);
      return response;
    },
    [],
  );

  return { cancelMessage, loading, error };
}
