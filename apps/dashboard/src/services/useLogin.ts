import { useCallback, useState } from "react";
import type { ServiceResponse, User } from "../types";
import { api, parseServiceResponse } from "./config";

/** The initial release has a single administrator, authenticated by password only. */
export function useLogin() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  const login = useCallback(
    async (password: string): Promise<ServiceResponse<User>> => {
      setLoading(true);
      setError(undefined);
      const response = await parseServiceResponse<User>(
        await api("auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password }),
        }),
      );
      if (response.error) setError(response.error);
      setLoading(false);
      return response;
    },
    [],
  );

  return { login, loading, error };
}
