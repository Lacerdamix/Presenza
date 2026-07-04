import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { expect, test } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { server } from "../../../test/mswServer";
import { AuthProvider } from "../hooks/useAuth";
import { LoginPage } from "./LoginPage";

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={["/login"]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/events" element={<h1>Eventos</h1>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

test("logs in and navigates to events", async () => {
  server.use(http.post("/api/auth/token/", () => HttpResponse.json({ access: "a", refresh: "r" })));
  renderLogin();
  await userEvent.type(screen.getByLabelText("Usuário"), "ana");
  await userEvent.type(screen.getByLabelText("Senha"), "s3cret-pass");
  await userEvent.click(screen.getByRole("button", { name: "Entrar" }));
  await waitFor(() => expect(screen.getByRole("heading", { name: "Eventos" })).toBeInTheDocument());
});
