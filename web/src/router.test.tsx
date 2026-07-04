import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { expect, test } from "vitest";
import { queryClient } from "./shared/lib/queryClient";
import { AuthProvider } from "./modules/auth/hooks/useAuth";
import { tokenStorage } from "./shared/lib/tokenStorage";
import { RequireAuth } from "./modules/auth/components/RequireAuth";
import { LoginPage } from "./modules/auth/pages/LoginPage";

test("unauthenticated visit to a protected route redirects to /login", () => {
  tokenStorage.clear();
  const r = createMemoryRouter(
    [
      { path: "/login", element: <LoginPage /> },
      { element: <RequireAuth />, children: [{ path: "/events", element: <h1>Eventos</h1> }] },
    ],
    { initialEntries: ["/events"] },
  );
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={r} />
      </AuthProvider>
    </QueryClientProvider>,
  );
  expect(screen.getByRole("heading", { name: "Entrar" })).toBeInTheDocument();
});
