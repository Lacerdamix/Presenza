import { tokenStorage } from "./tokenStorage";
import type { ApiError } from "../types/apiError";

interface RequestOptions {
  method?: string;
  json?: unknown;
  body?: BodyInit;
  auth?: boolean;
  onAuthFail?: () => void;
}

function redirectToLogin(): void {
  window.location.assign("/login");
}

function networkError(): ApiError {
  return { status: 0, data: "network" };
}

async function safeFetch(path: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(path, init);
  } catch {
    throw networkError();
  }
}

async function refreshAccessToken(): Promise<boolean> {
  const refresh = tokenStorage.getRefresh();
  if (!refresh) return false;
  const res = await safeFetch("/api/auth/token/refresh/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh }),
  });
  if (!res.ok) return false;
  const data = (await res.json()) as { access: string };
  tokenStorage.setTokens(data.access, refresh);
  return true;
}

function buildInit(options: RequestOptions): RequestInit {
  const headers: Record<string, string> = {};
  const auth = options.auth ?? true;
  if (auth) {
    const access = tokenStorage.getAccess();
    if (access) headers["Authorization"] = `Bearer ${access}`;
  }
  let body = options.body;
  if (options.json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.json);
  }
  return { method: options.method ?? "GET", headers, body };
}

async function parse<T>(res: Response): Promise<T> {
  const text = await res.text();
  if (!text) return undefined as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    return text as T;
  }
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const auth = options.auth ?? true;
  let res = await safeFetch(path, buildInit(options));

  if (res.status === 401 && auth) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      res = await safeFetch(path, buildInit(options)); // retry once
    } else {
      tokenStorage.clear();
      (options.onAuthFail ?? redirectToLogin)();
      const err: ApiError = { status: 401, data: await parse(res) };
      throw err;
    }
  }

  if (!res.ok) {
    const err: ApiError = { status: res.status, data: await parse(res) };
    throw err;
  }
  return parse<T>(res);
}
