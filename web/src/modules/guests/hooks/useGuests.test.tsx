import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, test } from "vitest";
import type { ReactNode } from "react";
import { server } from "../../../test/mswServer";
import { queryClient } from "../../../shared/lib/queryClient";
import { useGuestsList, useApproveGuest } from "./useGuests";

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
beforeEach(() => queryClient.clear());

test("approve invalidates the guest list so it refetches", async () => {
  let listCalls = 0;
  const guest = { id: 5, name: "Carlos", phone: "", status: "registered",
    invite_token: "t", invite_url: "u", num_companions: 0, registered_at: "x", created_at: "x" };
  server.use(
    http.get("/api/events/1/guests/", () => { listCalls++;
      return HttpResponse.json({ count: 1, next: null, previous: null,
        results: [{ ...guest, status: listCalls === 1 ? "registered" : "approved" }] }); }),
    http.post("/api/events/1/guests/5/approve/", () => HttpResponse.json({ status: "approved" })),
  );
  const { result } = renderHook(
    () => ({ list: useGuestsList(1, undefined, 1), approve: useApproveGuest(1) }), { wrapper });
  await waitFor(() => expect(result.current.list.isSuccess).toBe(true));
  await act(async () => { await result.current.approve.mutateAsync(5); });
  await waitFor(() => expect(listCalls).toBeGreaterThanOrEqual(2));
});
