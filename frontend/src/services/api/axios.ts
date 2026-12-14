import axios, { AxiosRequestConfig } from "axios";
import { SESSION_EXPIRED_EVENT, clearSession, getAccessToken, getRefreshToken, saveSession } from "@/lib/session";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

const instance = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  // Without a limit a sleeping server leaves the screen loading forever
  timeout: 45_000,
  headers: {
    "Content-Type": "application/json",
  },
});

/** "expired" = sign in again. "unreachable" = network or server trouble, so stay signed in. */
type RefreshResult = { token: string } | "expired" | "unreachable";

let refreshPromise: Promise<RefreshResult> | null = null;

async function requestNewToken(failedToken: string | null): Promise<RefreshResult> {
  // Another tab may have refreshed while we waited for the lock
  const current = getAccessToken();
  if (current && failedToken && current !== failedToken) return { token: current };

  try {
    const res = await axios.post(
      `${API_BASE_URL}/auth/refresh`,
      { refreshToken: getRefreshToken() ?? undefined },
      { withCredentials: true, timeout: 45_000 }
    );
    const data = res.data?.data ?? res.data;
    if (!data?.token) return "expired";
    saveSession(data.token, data.refreshToken);
    return { token: data.token };
  } catch (error: any) {
    const status = error.response?.status;
    return status === 401 || status === 403 ? "expired" : "unreachable";
  }
}

function refreshAccessToken(failedToken: string | null): Promise<RefreshResult> {
  if (!refreshPromise) {
    // A refresh token works only once, so tabs must take turns
    const run = () => requestNewToken(failedToken);
    const locks = typeof navigator !== "undefined" ? navigator.locks : undefined;
    const pending: Promise<RefreshResult> = locks ? locks.request("gh-refresh", run).then((r) => r) : run();
    refreshPromise = pending.finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

instance.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    try {
      const token = getAccessToken();
      if (token && !config.headers?.Authorization) {
        config.headers = config.headers || {};
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch {}
  }
  return config;
});

function formatApiError(error: any): Error {
  const data = error.response?.data;
  let message = data?.message || data?.error || error.message || "An unexpected error occurred";

  // Extract detailed Zod validation messages if present
  if (Array.isArray(data?.errors) && data.errors.length > 0) {
    const fieldMessages = data.errors
      .map((e: any) => {
        if (typeof e === "string") return e;
        if (e?.field && /^(required|invalid)/i.test(String(e.message || ""))) {
          return `${e.field}: ${e.message}`;
        }
        return e?.message;
      })
      .filter(Boolean);
    if (fieldMessages.length > 0) {
      message = fieldMessages.join(". ");
    }
  }

  if (error.code === "ECONNABORTED") {
    message = "The server took too long to answer. Please try again.";
  }

  if (message === "Endpoint not found") {
    message =
      "The server is out of date and is missing this feature. Restart the backend (run npm run dev in the backend folder), then try again.";
  }

  return new Error(message);
}

instance.interceptors.response.use(
  (response) => response.data?.data ?? response.data,
  async (error) => {
    const originalRequest = error.config as (AxiosRequestConfig & { _retry?: boolean }) | undefined;
    const status = error.response?.status;
    const reqUrl = String(originalRequest?.url || "");

    const isAuthEndpoint =
      reqUrl.includes("/auth/login") ||
      reqUrl.includes("/auth/register") ||
      reqUrl.includes("/auth/refresh") ||
      reqUrl.includes("/auth/logout");

    if (status === 401 && originalRequest && !originalRequest._retry && !isAuthEndpoint) {
      originalRequest._retry = true;
      const sent = String(originalRequest.headers?.Authorization || "").replace("Bearer ", "") || null;
      const result = await refreshAccessToken(sent);

      if (typeof result === "object") {
        originalRequest.headers = originalRequest.headers || {};
        originalRequest.headers.Authorization = `Bearer ${result.token}`;
        return instance(originalRequest);
      }

      if (result === "unreachable") {
        return Promise.reject(new Error("Could not reach the server. Check your internet connection and try again."));
      }

      if (typeof window !== "undefined") {
        clearSession();
        window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT));
      }
    }

    // The server refused a change because the free trial expired: tell the app so it can explain
    if (status === 403 && error.response?.data?.code === "TRIAL_EXPIRED" && typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("trial-expired", { detail: { message: error.response.data.message } }));
    }

    return Promise.reject(formatApiError(error));
  }
);

export const api = {
  get: <T = any>(url: string, config?: any): Promise<T> =>
    instance.get(url, config) as unknown as Promise<T>,
  post: <T = any>(url: string, data?: any, config?: any): Promise<T> =>
    instance.post(url, data, config) as unknown as Promise<T>,
  put: <T = any>(url: string, data?: any, config?: any): Promise<T> =>
    instance.put(url, data, config) as unknown as Promise<T>,
  patch: <T = any>(url: string, data?: any, config?: any): Promise<T> =>
    instance.patch(url, data, config) as unknown as Promise<T>,
  delete: <T = any>(url: string, config?: any): Promise<T> =>
    instance.delete(url, config) as unknown as Promise<T>,
};

export default api;
