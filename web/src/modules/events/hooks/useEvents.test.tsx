import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { expect, test } from "vitest";
import type { ReactNode } from "react";
import { server } from "../../../test/mswServer";
import { queryClient } from "../../../shared/lib/queryClient";
import { useEventsList } from "./useEvents";

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

test("useEventsList returns the paginated results array", async () => {
  server.use(
    http.get("/api/events/", () =>
      HttpResponse.json({ count: 1, next: null, previous: null,
        results: [{ id: 1, name: "Ana", event_type: "party", date: null, created_at: "x" }] }),
    ),
  );
  const { result } = renderHook(() => useEventsList(1), { wrapper });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(result.current.data?.results[0].name).toBe("Ana");
});
