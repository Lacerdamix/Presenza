import { http, HttpResponse } from "msw";
import { beforeEach, expect, test, vi } from "vitest";
import { server } from "../../test/mswServer";
import { apiRequest } from "./apiClient";
import { tokenStorage } from "./tokenStorage";
import { isApiError } from "../types/apiError";

beforeEach(() => tokenStorage.clear());

test("attaches bearer token on authed request", async () => {
  tokenStorage.setTokens("access-1", "refresh-1");
  let seen = "";
  server.use(
    http.get("/api/ping/", ({ request }) => {
      seen = request.headers.get("authorization") ?? "";
      return HttpResponse.json({ ok: true });
    }),
  );
  const data = await apiRequest<{ ok: boolean }>("/api/ping/");
  expect(seen).toBe("Bearer access-1");
  expect(data.ok).toBe(true);
});

test("on 401 refreshes once and retries the original request", async () => {
  tokenStorage.setTokens("stale", "refresh-1");
  let refreshCalls = 0;
  server.use(
    http.get("/api/ping/", ({ request }) => {
      const auth = request.headers.get("authorization");
      if (auth === "Bearer stale") return new HttpResponse(null, { status: 401 });
      return HttpResponse.json({ retried: true });
    }),
    http.post("/api/auth/token/refresh/", () => {
      refreshCalls++;
      return HttpResponse.json({ access: "fresh" });
    }),
  );
  const data = await apiRequest<{ retried: boolean }>("/api/ping/");
  expect(data.retried).toBe(true);
  expect(tokenStorage.getAccess()).toBe("fresh");
  expect(refreshCalls).toBe(1); // refreshed exactly once
});

test("clears tokens and throws when refresh fails", async () => {
  tokenStorage.setTokens("stale", "bad-refresh");
  const redirect = vi.fn();
  server.use(
    http.get("/api/ping/", () => new HttpResponse(null, { status: 401 })),
    http.post("/api/auth/token/refresh/", () => new HttpResponse(null, { status: 401 })),
  );
  await expect(apiRequest("/api/ping/", { onAuthFail: redirect })).rejects.toSatisfy(
    (e: unknown) => isApiError(e) && e.status === 401,
  );
  expect(tokenStorage.getAccess()).toBeNull();
  expect(redirect).toHaveBeenCalledOnce();
});

test("network drop during the retry surfaces ApiError{status:0}", async () => {
  tokenStorage.setTokens("stale", "refresh-1");
  server.use(
    http.get("/api/ping/", ({ request }) => {
      const auth = request.headers.get("authorization");
      if (auth === "Bearer stale") return new HttpResponse(null, { status: 401 });
      return HttpResponse.error();
    }),
    http.post("/api/auth/token/refresh/", () => HttpResponse.json({ access: "fresh" })),
  );
  await expect(apiRequest("/api/ping/")).rejects.toSatisfy(
    (e: unknown) => isApiError(e) && e.status === 0,
  );
});

test("network drop during refresh surfaces ApiError{0} and keeps tokens", async () => {
  tokenStorage.setTokens("stale", "refresh-1");
  server.use(
    http.get("/api/ping/", () => new HttpResponse(null, { status: 401 })),
    http.post("/api/auth/token/refresh/", () => HttpResponse.error()),
  );
  await expect(apiRequest("/api/ping/")).rejects.toSatisfy(
    (e: unknown) => isApiError(e) && e.status === 0,
  );
  expect(tokenStorage.getAccess()).toBe("stale");
});
