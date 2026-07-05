import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, test, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { server } from "../../../test/mswServer";
import { queryClient } from "../../../shared/lib/queryClient";
import { InvitePage } from "./InvitePage";

beforeEach(() => {
  queryClient.clear();
  const track = { stop: vi.fn() };
  const stream = { getTracks: () => [track] } as unknown as MediaStream;
  Object.assign(navigator, { mediaDevices: { getUserMedia: vi.fn().mockResolvedValue(stream) } });
  // jsdom canvas.toBlob shim
  HTMLCanvasElement.prototype.getContext = vi.fn(() => ({ drawImage: vi.fn() })) as unknown as typeof HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.toBlob = function (cb: BlobCallback) { cb(new Blob(["x"], { type: "image/jpeg" })); };
  // jsdom doesn't implement video playback; stub so it resolves like a real browser
  HTMLMediaElement.prototype.play = vi.fn().mockResolvedValue(undefined);
});

function renderInvite() {
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/invite/tok"]}>
        <Routes><Route path="/invite/:token" element={<InvitePage />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function fillAndSubmit() {
  await userEvent.type(screen.getByLabelText("Seu nome"), "Carlos");
  await userEvent.click(await screen.findByRole("button", { name: "Tirar foto" }));
  await userEvent.click(await screen.findByRole("button", { name: "Confirmar presença" }));
}

test("successful registration shows the success screen", async () => {
  server.use(
    http.get("/api/invite/tok/", () => HttpResponse.json({ event_name: "Ana", event_type: "party", guest_name: "Carlos", status: "invited" })),
    http.post("/api/invite/tok/register/", () => HttpResponse.json({ status: "registered" })),
  );
  renderInvite();
  await screen.findByText("Ana");
  await fillAndSubmit();
  await waitFor(() => expect(screen.getByText(/Cadastro enviado/i)).toBeInTheDocument());
});

test("no-face 400 shows the retry message", async () => {
  server.use(
    http.get("/api/invite/tok/", () => HttpResponse.json({ event_name: "Ana", event_type: "party", guest_name: "Carlos", status: "invited" })),
    http.post("/api/invite/tok/register/", () => HttpResponse.json({ detail: "x" }, { status: 400 })),
  );
  renderInvite();
  await screen.findByText("Ana");
  await fillAndSubmit();
  await waitFor(() => expect(screen.getByText(/n[ãa]o detectamos um rosto/i)).toBeInTheDocument());
});

test("already-finalized invite is gated", async () => {
  server.use(
    http.get("/api/invite/tok/", () => HttpResponse.json({ event_name: "Ana", event_type: "party", guest_name: "Carlos", status: "approved" })),
  );
  renderInvite();
  await waitFor(() => expect(screen.getByText(/j[áa] foi finalizado/i)).toBeInTheDocument());
});

test("register 409 shows the already-finalized message", async () => {
  server.use(
    http.get("/api/invite/tok/", () => HttpResponse.json({ event_name: "Ana", event_type: "party", guest_name: "Carlos", status: "invited" })),
    http.post("/api/invite/tok/register/", () => HttpResponse.json({ detail: "x" }, { status: 409 })),
  );
  renderInvite();
  await screen.findByText("Ana");
  await fillAndSubmit();
  await waitFor(() => expect(screen.getByText(/j[áa] foi finalizado/i)).toBeInTheDocument());
});

test("register 503 shows the temporarily-unavailable message", async () => {
  server.use(
    http.get("/api/invite/tok/", () => HttpResponse.json({ event_name: "Ana", event_type: "party", guest_name: "Carlos", status: "invited" })),
    http.post("/api/invite/tok/register/", () => HttpResponse.json({ detail: "x" }, { status: 503 })),
  );
  renderInvite();
  await screen.findByText("Ana");
  await fillAndSubmit();
  await waitFor(() => expect(screen.getByText(/indispon[íi]vel/i)).toBeInTheDocument());
});
