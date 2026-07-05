import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, test } from "vitest";
import { server } from "../../../test/mswServer";
import { queryClient } from "../../../shared/lib/queryClient";
import { EventsListPage } from "./EventsListPage";

beforeEach(() => queryClient.clear());

test("shows events from the API", async () => {
  server.use(
    http.get("/api/events/", () =>
      HttpResponse.json({ count: 1, next: null, previous: null,
        results: [{ id: 1, name: "Casamento Ana", event_type: "wedding", date: null, created_at: "x" }] }),
    ),
  );
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter><EventsListPage /></MemoryRouter>
    </QueryClientProvider>,
  );
  await waitFor(() => expect(screen.getByText("Casamento Ana")).toBeInTheDocument());
});

test("creating an event refetches the list", async () => {
  let listCalls = 0;
  server.use(
    http.get("/api/events/", () => { listCalls++; return HttpResponse.json({ count: 0, next: null, previous: null, results: [] }); }),
    http.post("/api/events/", () => HttpResponse.json({ id: 1, name: "Festa", event_type: "party", date: null, created_at: "x" })),
  );
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter><EventsListPage /></MemoryRouter>
    </QueryClientProvider>,
  );
  await waitFor(() => expect(listCalls).toBe(1));
  await userEvent.type(screen.getByLabelText("Nome do evento"), "Festa");
  await userEvent.click(screen.getByRole("button", { name: "Criar evento" }));
  await waitFor(() => expect(listCalls).toBeGreaterThanOrEqual(2));
});
