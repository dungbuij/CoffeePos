"use client";

import { useEffect, useReducer, useState } from "react";
import { api, errorMessage } from "./api";
import { useAuthRedirect } from "./session";

export interface ApiState<T> {
  data: T | null;
  meta: Record<string, unknown>;
  error: string | null;
  loadedAt: number | null;
}

/**
 * Tải dữ liệu GET; đổi `path` hoặc gọi reload() để tải lại.
 * Dữ liệu cũ được giữ trong lúc tải lại để màn hình không nháy.
 */
export function useApiData<T>(path: string | null) {
  const redirectIfLoggedOut = useAuthRedirect();
  const [reloadKey, reload] = useReducer((n: number) => n + 1, 0);
  const [state, setState] = useState<ApiState<T>>({ data: null, meta: {}, error: null, loadedAt: null });

  useEffect(() => {
    if (!path) return;
    let alive = true;
    api<T>(path)
      .then(({ data, meta }) => {
        if (alive) setState({ data, meta, error: null, loadedAt: Date.now() });
      })
      .catch((err) => {
        if (alive && !redirectIfLoggedOut(err)) setState((s) => ({ ...s, error: errorMessage(err) }));
      });
    return () => {
      alive = false;
    };
  }, [path, reloadKey, redirectIfLoggedOut]);

  return { ...state, reload };
}
