import { useCallback, useEffect, useState } from "react";
import type { MessageStats, ServiceResponse } from "../types";
import { api, parseServiceResponse, withQuery } from "./config";

/** Aggregated status counts for a date range. The service computes them; no message list is downloaded. */
export function useGetMessageStats(
  params: { from?: string; to?: string } = {},
) {
  const [data, setData] = useState<MessageStats>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const paramsKey = JSON.stringify(params);

  const getMessageStats = useCallback(async (): Promise<
    ServiceResponse<MessageStats>
  > => {
    setLoading(true);
    setError(undefined);
    const response = await parseServiceResponse<MessageStats>(
      await api(
        withQuery(
          "messages/stats",
          JSON.parse(paramsKey) as { from?: string; to?: string },
        ),
        { method: "GET" },
      ),
    );
    if (response.error) setError(response.error);
    if (response.data) setData(response.data);
    setLoading(false);
    return response;
  }, [paramsKey]);

  useEffect(() => {
    void getMessageStats();
  }, [getMessageStats]);

  return { data, loading, error, getMessageStats };
}
