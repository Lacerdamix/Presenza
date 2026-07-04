import { act, renderHook, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, test } from "vitest";
import { server } from "../../../test/mswServer";
import { tokenStorage } from "../../../shared/lib/tokenStorage";
import { AuthProvider, useAuth } from "./useAuth";

beforeEach(() => tokenStorage.clear());

test("login stores tokens and flips isAuthenticated", async () => {
  server.use(
    http.post("/api/auth/token/", () =>
      HttpResponse.json({ access: "a", refresh: "r" }),
    ),
  );
  const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });
  expect(result.current.isAuthenticated).toBe(false);
  await act(async () => {
    await result.current.login({ username: "ana", password: "s3cret-pass" });
  });
  await waitFor(() => expect(result.current.isAuthenticated).toBe(true));
  expect(tokenStorage.getAccess()).toBe("a");
});

test("logout clears tokens", async () => {
  tokenStorage.setTokens("a", "r");
  const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });
  act(() => result.current.logout());
  expect(result.current.isAuthenticated).toBe(false);
  expect(tokenStorage.getAccess()).toBeNull();
});
