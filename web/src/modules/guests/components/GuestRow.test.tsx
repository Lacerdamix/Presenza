import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, test } from "vitest";
import { server } from "../../../test/mswServer";
import { queryClient } from "../../../shared/lib/queryClient";
import { GuestRow } from "./GuestRow";
import type { Guest } from "../types";

beforeEach(() => queryClient.clear());
const base: Guest = { id: 5, name: "Carlos", phone: "", status: "registered",
  invite_token: "t", invite_url: "u", num_companions: 0, registered_at: "x", created_at: "x" };

function renderRow(guest: Guest) {
  return render(
    <QueryClientProvider client={queryClient}>
      <GuestRow guest={guest} eventId={1} eventName="Casamento Ana" />
    </QueryClientProvider>,
  );
}

test("registered guest shows approve/reject and approving calls the API", async () => {
  let approved = false;
  server.use(
    http.post("/api/events/1/guests/5/approve/", () => { approved = true; return HttpResponse.json({ status: "approved" }); }),
    http.get("/api/events/1/guests/", () => HttpResponse.json({ count: 0, next: null, previous: null, results: [] })),
  );
  renderRow(base);
  await userEvent.click(screen.getByRole("button", { name: "Aprovar" }));
  await waitFor(() => expect(approved).toBe(true));
});

test("registered guest reject calls the reject endpoint", async () => {
  let rejected = false;
  server.use(
    http.post("/api/events/1/guests/5/reject/", () => { rejected = true; return HttpResponse.json({ status: "rejected" }); }),
    http.get("/api/events/1/guests/", () => HttpResponse.json({ count: 0, next: null, previous: null, results: [] })),
  );
  renderRow(base);
  await userEvent.click(screen.getByRole("button", { name: "Rejeitar" }));
  await waitFor(() => expect(rejected).toBe(true));
});

test("approved guest hides approve/reject buttons", () => {
  renderRow({ ...base, status: "approved" });
  expect(screen.queryByRole("button", { name: "Aprovar" })).not.toBeInTheDocument();
});
