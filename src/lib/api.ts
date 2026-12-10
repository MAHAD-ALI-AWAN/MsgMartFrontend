const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface ApiOptions {
  method?: HttpMethod;
  body?: unknown;
  token?: string;
  headers?: Record<string, string>;
}

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { method = "GET", body, token, headers = {} } = options;
  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    // Validation errors arrive as a list.
    const detail = Array.isArray(payload.message) ? payload.message.join(". ") : payload.message;
    throw new Error(typeof detail === "string" && detail ? detail : `Request failed with status ${response.status}`);
  }
  return payload as T;
}

export const apiClient = {
  get: <T>(path: string, token?: string) => api<T>(path, { method: "GET", token }),
  post: <T>(path: string, body?: unknown, token?: string) => api<T>(path, { method: "POST", body, token }),
  put: <T>(path: string, body?: unknown, token?: string) => api<T>(path, { method: "PUT", body, token }),
  patch: <T>(path: string, body?: unknown, token?: string) => api<T>(path, { method: "PATCH", body, token }),
  delete: <T>(path: string, body?: unknown, token?: string) => api<T>(path, { method: "DELETE", body, token }),
};
