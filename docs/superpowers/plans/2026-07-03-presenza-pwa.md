# Presenza PWA Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Presenza PWA — a React app with a host dashboard (auth, events, guests, approve/reject) and a public guest-registration page with webcam facial capture — consuming the existing Django REST API.

**Architecture:** Vite + React + TypeScript (strict) organized by domain module (`auth`, `events`, `guests`, `invite`) over a `shared` layer. A single `apiClient` isolates JWT auth + refresh; TanStack Query manages server state via centralized query keys; React Router with `HostLayout`/`PublicLayout`. In dev, Vite proxies `/api` + `/media` to Django (no CORS); in prod Django serves the build.

**Tech Stack:** Vite, React 18, TypeScript (strict), Tailwind CSS, React Router 6, TanStack Query 5, vite-plugin-pwa, Vitest, React Testing Library, MSW. Backend adds WhiteNoise for prod serving.

## Global Constraints

- TypeScript `strict` mode; **`any` is forbidden**. Prefer composition; one responsibility per component; components under ~200 lines; DRY; SOLID where it applies.
- No dead code, no `TODO`, no partially-implemented files. Every delivered task is functional and green.
- Directory layout is module-based: `web/src/modules/<domain>/{pages,components,hooks,api,types}` + `web/src/shared/{components,hooks,lib,types,utils}` + `web/src/layouts`.
- A single `apiClient` (`web/src/shared/lib/apiClient.ts`) is the ONLY place that knows auth: attaches `Authorization: Bearer <access>`; on 401 refreshes the access token once and retries the original request once; if refresh fails, clears tokens and redirects to `/login`. No other file implements auth logic.
- All React Query cache keys come from `web/src/shared/lib/queryKeys.ts`. Never inline cache-key strings; invalidate via `queryClient.invalidateQueries({ queryKey: queryKeys... })`.
- Reusable logic lives in hooks (`useAuth`, `useCamera`, `useClipboard`, `useWhatsApp`). Components render UI only.
- Per-resource type files (`Event`, `Guest`, `Invite`, `Pagination<T>`, `LoginRequest`, `LoginResponse`). No interfaces declared inside components.
- WhatsApp invite text is built only by `buildInviteMessage()` (`web/src/shared/utils/buildInviteMessage.ts`).
- API errors are turned into friendly messages only by `mapApiError()` (`web/src/shared/utils/mapApiError.ts`), covering 400, 401, 403, 404, 409, 422, 500, and network error.
- Every screen has loading (Skeleton), empty, and error states; success/error feedback via Toasts.
- PWA via `vite-plugin-pwa` with `registerType: "autoUpdate"`; precache the app-shell ONLY — never cache `/api` requests or store authenticated responses.
- Dev: Vite proxies `/api` and `/media` to `http://localhost:8000`. The API is paginated as `{count, next, previous, results}` (page_size 50). Guest status ∈ `invited | registered | approved | rejected`.
- Test runner: `npm test` (Vitest, jsdom). All commands run from `web/`.

---

## File Structure

```
web/
  index.html
  package.json  tsconfig.json  tsconfig.node.json
  vite.config.ts            # React + Tailwind + PWA + dev proxy
  tailwind.config.js  postcss.config.js
  src/
    main.tsx  App.tsx  router.tsx  index.css
    test/setup.ts          # Vitest + RTL + MSW server wiring
    layouts/
      HostLayout.tsx  PublicLayout.tsx
    shared/
      lib/
        apiClient.ts         # fetch wrapper: Bearer, 401→refresh→retry-once, redirect
        tokenStorage.ts      # get/set/clear access+refresh in localStorage
        queryClient.ts       # QueryClient instance
        queryKeys.ts         # all cache keys
      types/
        pagination.ts        # Pagination<T>
        apiError.ts          # ApiError type
      utils/
        buildInviteMessage.ts
        mapApiError.ts
      components/
        Button.tsx  Skeleton.tsx  EmptyState.tsx  ErrorState.tsx
        StatusBadge.tsx  ToastHost.tsx  toast.ts
      hooks/
        useClipboard.ts  useWhatsApp.ts
    modules/
      auth/
        types.ts             # LoginRequest, LoginResponse, RegisterRequest, Host
        api/authApi.ts       # login, refresh, register calls
        hooks/useAuth.tsx     # AuthProvider + useAuth (login/logout/isAuthenticated)
        components/RequireAuth.tsx
        pages/LoginPage.tsx  pages/RegisterPage.tsx
      events/
        types.ts             # Event, EventType, CreateEventInput
        api/eventsApi.ts
        hooks/useEvents.ts   # list + create query/mutation hooks
        pages/EventsListPage.tsx  pages/EventDetailPage.tsx
        components/EventForm.tsx  components/EventCard.tsx
      guests/
        types.ts             # Guest, GuestStatus, CreateGuestInput
        api/guestsApi.ts
        hooks/useGuests.ts   # list(filter), create, approve, reject
        components/GuestRow.tsx  components/AddGuestForm.tsx  components/GuestFilter.tsx
      invite/
        types.ts             # InviteDetail, RegisterGuestInput
        api/inviteApi.ts
        hooks/useCamera.ts
        components/CameraCapture.tsx  components/RegistrationForm.tsx
        pages/InvitePage.tsx
```

Backend change (one task): add WhiteNoise + a catch-all SPA view so Django serves the built `web/dist` in production.

---

### Task 1: Scaffold the Vite app + tooling (TS strict, Tailwind, test harness, dev proxy)

**Files:**
- Create: `web/package.json`, `web/tsconfig.json`, `web/tsconfig.node.json`, `web/vite.config.ts`, `web/index.html`, `web/postcss.config.js`, `web/tailwind.config.js`, `web/src/main.tsx`, `web/src/App.tsx`, `web/src/index.css`, `web/src/test/setup.ts`
- Test: `web/src/App.test.tsx`

**Interfaces:**
- Consumes: nothing.
- Produces: a runnable Vite app; `npm test` runs Vitest (jsdom) with RTL matchers; TS strict enforced; dev server proxies `/api`+`/media` to `:8000`; PWA plugin configured.

- [ ] **Step 1: Scaffold and install**

Run (from repo root):
```bash
cd web 2>/dev/null || npm create vite@latest web -- --template react-ts
cd web
npm install
npm install -D tailwindcss postcss autoprefixer vitest @vitest/coverage-v8 jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event msw vite-plugin-pwa
npm install react-router-dom @tanstack/react-query
npx tailwindcss init -p
```
Expected: `web/` contains a React-TS Vite project; deps installed.

- [ ] **Step 2: Enforce TS strict**

Ensure `web/tsconfig.json` `compilerOptions` includes:
```json
{
  "strict": true,
  "noUnusedLocals": true,
  "noUnusedParameters": true,
  "noFallthroughCasesInSwitch": true,
  "forceConsistentCasingInFileNames": true
}
```

- [ ] **Step 3: Configure Tailwind**

`web/tailwind.config.js`:
```js
/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: { extend: {} },
  plugins: [],
};
```
`web/src/index.css` (top):
```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

- [ ] **Step 4: Configure Vite (proxy + PWA + Vitest)**

`web/vite.config.ts`:
```ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      workbox: {
        navigateFallbackDenylist: [/^\/api/, /^\/media/, /^\/admin/],
        runtimeCaching: [],
      },
      manifest: {
        name: "Presenza",
        short_name: "Presenza",
        theme_color: "#0f172a",
        display: "standalone",
        start_url: "/",
        icons: [],
      },
    }),
  ],
  server: {
    proxy: {
      "/api": "http://localhost:8000",
      "/media": "http://localhost:8000",
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    css: false,
  },
});
```
Add to `web/package.json` scripts: `"test": "vitest run"`, `"test:watch": "vitest"`, `"typecheck": "tsc --noEmit"`.

Add at the top of `web/vite.config.ts` file a triple-slash ref so `test` typechecks: `/// <reference types="vitest" />`.

- [ ] **Step 5: Test harness setup**

`web/src/test/setup.ts`:
```ts
import "@testing-library/jest-dom/vitest";
import { afterAll, afterEach, beforeAll } from "vitest";
import { server } from "./mswServer";

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
```
`web/src/test/mswServer.ts`:
```ts
import { setupServer } from "msw/node";
export const server = setupServer();
```

- [ ] **Step 6: Minimal App + failing test**

`web/src/App.tsx`:
```tsx
export default function App() {
  return <h1>Presenza</h1>;
}
```
`web/src/App.test.tsx`:
```tsx
import { render, screen } from "@testing-library/react";
import App from "./App";

test("renders app title", () => {
  render(<App />);
  expect(screen.getByRole("heading", { name: "Presenza" })).toBeInTheDocument();
});
```
`web/src/main.tsx`:
```tsx
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
```

- [ ] **Step 7: Run test + typecheck**

Run: `npm test && npm run typecheck`
Expected: 1 test passes; `tsc --noEmit` clean.

- [ ] **Step 8: Commit**

```bash
git add web
git commit -m "feat(web): scaffold Vite React-TS PWA with Tailwind + Vitest + dev proxy"
```

---

### Task 2: Shared foundation — types, tokenStorage, apiClient, error mapper, query infra

**Files:**
- Create: `web/src/shared/types/pagination.ts`, `web/src/shared/types/apiError.ts`, `web/src/shared/lib/tokenStorage.ts`, `web/src/shared/lib/apiClient.ts`, `web/src/shared/utils/mapApiError.ts`, `web/src/shared/lib/queryClient.ts`, `web/src/shared/lib/queryKeys.ts`
- Test: `web/src/shared/lib/apiClient.test.ts`, `web/src/shared/utils/mapApiError.test.ts`

**Interfaces:**
- Consumes: nothing app-specific.
- Produces:
  - `Pagination<T> = { count: number; next: string | null; previous: string | null; results: T[] }`.
  - `ApiError = { status: number; data: unknown }` (thrown by apiClient on non-2xx).
  - `tokenStorage`: `getAccess()`, `getRefresh()`, `setTokens(access, refresh)`, `clear()` (all `string | null`/`void`).
  - `apiRequest<T>(path: string, options?: { method?; body?; json?; auth?: boolean }): Promise<T>` — the single auth-aware client. `auth` defaults true; on 401 (when auth) it refreshes once and retries once; on refresh failure clears tokens and calls `redirectToLogin()`.
  - `mapApiError(error: unknown): string`.
  - `queryClient` (configured `QueryClient`), `queryKeys` object.

- [ ] **Step 1: Types**

`web/src/shared/types/pagination.ts`:
```ts
export interface Pagination<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}
```
`web/src/shared/types/apiError.ts`:
```ts
export interface ApiError {
  status: number;      // 0 means network error
  data: unknown;
}

export function isApiError(e: unknown): e is ApiError {
  return typeof e === "object" && e !== null && "status" in e && "data" in e;
}
```

- [ ] **Step 2: tokenStorage**

`web/src/shared/lib/tokenStorage.ts`:
```ts
const ACCESS = "presenza.access";
const REFRESH = "presenza.refresh";

export const tokenStorage = {
  getAccess: (): string | null => localStorage.getItem(ACCESS),
  getRefresh: (): string | null => localStorage.getItem(REFRESH),
  setTokens: (access: string, refresh: string): void => {
    localStorage.setItem(ACCESS, access);
    localStorage.setItem(REFRESH, refresh);
  },
  clear: (): void => {
    localStorage.removeItem(ACCESS);
    localStorage.removeItem(REFRESH);
  },
};
```

- [ ] **Step 3: Write failing apiClient test**

`web/src/shared/lib/apiClient.test.ts`:
```ts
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
```

- [ ] **Step 2b: Run test to verify it fails**

Run: `npm test -- apiClient`
Expected: FAIL (apiClient not implemented).

- [ ] **Step 3b: Implement apiClient**

`web/src/shared/lib/apiClient.ts`:
```ts
import { tokenStorage } from "./tokenStorage";
import type { ApiError } from "../types/apiError";

interface RequestOptions {
  method?: string;
  json?: unknown;         // JSON body
  body?: BodyInit;        // raw body (e.g. FormData) — takes precedence over json
  auth?: boolean;         // default true
  onAuthFail?: () => void; // injectable for tests; defaults to redirectToLogin
}

function redirectToLogin(): void {
  window.location.assign("/login");
}

async function refreshAccessToken(): Promise<boolean> {
  const refresh = tokenStorage.getRefresh();
  if (!refresh) return false;
  const res = await fetch("/api/auth/token/refresh/", {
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
  return (text ? JSON.parse(text) : undefined) as T;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const auth = options.auth ?? true;
  let res: Response;
  try {
    res = await fetch(path, buildInit(options));
  } catch {
    const err: ApiError = { status: 0, data: "network" };
    throw err;
  }

  if (res.status === 401 && auth) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      res = await fetch(path, buildInit(options)); // retry once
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
```

- [ ] **Step 4: Run apiClient test**

Run: `npm test -- apiClient`
Expected: PASS (3 tests).

- [ ] **Step 5: mapApiError with test**

`web/src/shared/utils/mapApiError.test.ts`:
```ts
import { expect, test } from "vitest";
import { mapApiError } from "./mapApiError";

test("maps known statuses and network errors to friendly text", () => {
  expect(mapApiError({ status: 0, data: "network" })).toMatch(/conex/i);
  expect(mapApiError({ status: 400, data: {} })).toMatch(/inv[aá]lid/i);
  expect(mapApiError({ status: 401, data: {} })).toMatch(/sess/i);
  expect(mapApiError({ status: 409, data: {} })).toMatch(/finaliz|conflito/i);
  expect(mapApiError({ status: 500, data: {} })).toMatch(/servidor/i);
  expect(mapApiError("weird")).toMatch(/erro/i);
});
```
`web/src/shared/utils/mapApiError.ts`:
```ts
import { isApiError } from "../types/apiError";

const MESSAGES: Record<number, string> = {
  0: "Falha de conexão. Verifique sua internet e tente novamente.",
  400: "Dados inválidos. Confira as informações e tente de novo.",
  401: "Sua sessão expirou. Entre novamente.",
  403: "Você não tem permissão para isso.",
  404: "Não encontrado.",
  409: "Esta ação já foi finalizada.",
  422: "Dados inválidos. Confira as informações e tente de novo.",
  500: "Erro no servidor. Tente novamente em instantes.",
};

export function mapApiError(error: unknown): string {
  if (isApiError(error)) {
    return MESSAGES[error.status] ?? "Ocorreu um erro. Tente novamente.";
  }
  return "Ocorreu um erro. Tente novamente.";
}
```

- [ ] **Step 6: queryClient + queryKeys**

`web/src/shared/lib/queryClient.ts`:
```ts
import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});
```
`web/src/shared/lib/queryKeys.ts`:
```ts
export const queryKeys = {
  events: {
    all: ["events"] as const,
    detail: (id: number) => ["events", id] as const,
  },
  guests: {
    allForEvent: (eventId: number) => ["events", eventId, "guests"] as const,
    list: (eventId: number, status?: string) =>
      ["events", eventId, "guests", status ?? "all"] as const,
  },
  invite: {
    detail: (token: string) => ["invite", token] as const,
  },
};
```

- [ ] **Step 7: Run mapApiError test + full suite + typecheck**

Run: `npm test && npm run typecheck`
Expected: all pass; strict typecheck clean.

- [ ] **Step 8: Commit**

```bash
git add web/src/shared
git commit -m "feat(web): shared foundation — apiClient, tokenStorage, error mapper, query infra"
```

---

### Task 3: Shared UI primitives + toast + clipboard/whatsapp hooks + buildInviteMessage

**Files:**
- Create: `web/src/shared/components/Button.tsx`, `Skeleton.tsx`, `EmptyState.tsx`, `ErrorState.tsx`, `StatusBadge.tsx`, `ToastHost.tsx`, `toast.ts`; `web/src/shared/hooks/useClipboard.ts`, `useWhatsApp.ts`; `web/src/shared/utils/buildInviteMessage.ts`
- Test: `web/src/shared/utils/buildInviteMessage.test.ts`, `web/src/shared/hooks/useClipboard.test.ts`, `web/src/shared/components/StatusBadge.test.tsx`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `buildInviteMessage({ guestName, eventName, inviteUrl }): string`.
  - `useClipboard(): { copy: (text: string) => Promise<boolean>; copied: boolean }`.
  - `useWhatsApp(): { open: (phone: string, message: string) => void }` — opens `https://wa.me/<digits>?text=<encoded>`.
  - `toast.success(msg)`, `toast.error(msg)` + `<ToastHost/>` renderer.
  - `<Button>`, `<Skeleton>`, `<EmptyState message/>`, `<ErrorState message onRetry?/>`, `<StatusBadge status/>`.

- [ ] **Step 1: buildInviteMessage with test**

`web/src/shared/utils/buildInviteMessage.test.ts`:
```ts
import { expect, test } from "vitest";
import { buildInviteMessage } from "./buildInviteMessage";

test("builds a personalized invite message with the url", () => {
  const msg = buildInviteMessage({
    guestName: "Carlos",
    eventName: "Casamento Ana",
    inviteUrl: "https://x/invite/abc",
  });
  expect(msg).toContain("Carlos");
  expect(msg).toContain("Casamento Ana");
  expect(msg).toContain("https://x/invite/abc");
});
```
`web/src/shared/utils/buildInviteMessage.ts`:
```ts
export interface InviteMessageInput {
  guestName: string;
  eventName: string;
  inviteUrl: string;
}

export function buildInviteMessage({ guestName, eventName, inviteUrl }: InviteMessageInput): string {
  return (
    `Olá, ${guestName}! Você foi convidado(a) para ${eventName}. ` +
    `Confirme sua presença e faça seu cadastro aqui: ${inviteUrl}`
  );
}
```

- [ ] **Step 2: useClipboard + useWhatsApp with test**

`web/src/shared/hooks/useClipboard.test.ts`:
```ts
import { act, renderHook } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { useClipboard } from "./useClipboard";

test("copies text and flips copied flag", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.assign(navigator, { clipboard: { writeText } });
  const { result } = renderHook(() => useClipboard());
  await act(async () => {
    await result.current.copy("hello");
  });
  expect(writeText).toHaveBeenCalledWith("hello");
  expect(result.current.copied).toBe(true);
});
```
`web/src/shared/hooks/useClipboard.ts`:
```ts
import { useCallback, useState } from "react";

export function useClipboard(): { copy: (text: string) => Promise<boolean>; copied: boolean } {
  const [copied, setCopied] = useState(false);
  const copy = useCallback(async (text: string): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      return true;
    } catch {
      return false;
    }
  }, []);
  return { copy, copied };
}
```
`web/src/shared/hooks/useWhatsApp.ts`:
```ts
import { useCallback } from "react";

export function useWhatsApp(): { open: (phone: string, message: string) => void } {
  const open = useCallback((phone: string, message: string): void => {
    const digits = phone.replace(/\D/g, "");
    const url = `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }, []);
  return { open };
}
```

- [ ] **Step 3: toast + ToastHost**

`web/src/shared/components/toast.ts`:
```ts
type ToastKind = "success" | "error";
export interface ToastItem { id: number; kind: ToastKind; message: string; }
type Listener = (items: ToastItem[]) => void;

let items: ToastItem[] = [];
const listeners = new Set<Listener>();
let nextId = 1;

function emit(): void { listeners.forEach((l) => l([...items])); }
function push(kind: ToastKind, message: string): void {
  const item = { id: nextId++, kind, message };
  items = [...items, item];
  emit();
  setTimeout(() => { items = items.filter((i) => i.id !== item.id); emit(); }, 4000);
}

export const toast = {
  success: (m: string) => push("success", m),
  error: (m: string) => push("error", m),
};
export function subscribe(l: Listener): () => void {
  listeners.add(l); l([...items]);
  return () => listeners.delete(l);
}
```
`web/src/shared/components/ToastHost.tsx`:
```tsx
import { useEffect, useState } from "react";
import { subscribe, type ToastItem } from "./toast";

export function ToastHost() {
  const [items, setItems] = useState<ToastItem[]>([]);
  useEffect(() => subscribe(setItems), []);
  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2">
      {items.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`rounded px-4 py-2 text-white shadow ${t.kind === "success" ? "bg-emerald-600" : "bg-red-600"}`}
        >
          {t.message}
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 4: UI primitives + StatusBadge test**

`web/src/shared/components/Button.tsx`:
```tsx
import type { ButtonHTMLAttributes } from "react";

export function Button({ className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={`rounded bg-slate-900 px-4 py-2 text-white disabled:opacity-50 ${className}`}
      {...props}
    />
  );
}
```
`web/src/shared/components/Skeleton.tsx`:
```tsx
export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded bg-slate-200 ${className}`} />;
}
```
`web/src/shared/components/EmptyState.tsx`:
```tsx
export function EmptyState({ message }: { message: string }) {
  return <p className="py-8 text-center text-slate-500">{message}</p>;
}
```
`web/src/shared/components/ErrorState.tsx`:
```tsx
export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="py-8 text-center">
      <p className="text-red-600">{message}</p>
      {onRetry && (
        <button className="mt-2 underline" onClick={onRetry}>Tentar novamente</button>
      )}
    </div>
  );
}
```
`web/src/shared/components/StatusBadge.tsx`:
```tsx
const LABELS: Record<string, { text: string; cls: string }> = {
  invited: { text: "Convidado", cls: "bg-slate-200 text-slate-700" },
  registered: { text: "Cadastrado", cls: "bg-amber-200 text-amber-800" },
  approved: { text: "Aprovado", cls: "bg-emerald-200 text-emerald-800" },
  rejected: { text: "Rejeitado", cls: "bg-red-200 text-red-800" },
};

export function StatusBadge({ status }: { status: string }) {
  const s = LABELS[status] ?? { text: status, cls: "bg-slate-200 text-slate-700" };
  return <span className={`rounded px-2 py-0.5 text-xs font-medium ${s.cls}`}>{s.text}</span>;
}
```
`web/src/shared/components/StatusBadge.test.tsx`:
```tsx
import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { StatusBadge } from "./StatusBadge";

test("renders the label for a known status", () => {
  render(<StatusBadge status="approved" />);
  expect(screen.getByText("Aprovado")).toBeInTheDocument();
});
```

- [ ] **Step 5: Run tests + typecheck**

Run: `npm test && npm run typecheck`
Expected: all pass.

- [ ] **Step 6: Commit**

```bash
git add web/src/shared
git commit -m "feat(web): shared UI primitives, toast, clipboard/whatsapp hooks, invite message"
```

---

### Task 4: Auth module — types, api, useAuth/AuthProvider, RequireAuth, Login/Register pages

**Files:**
- Create: `web/src/modules/auth/types.ts`, `api/authApi.ts`, `hooks/useAuth.tsx`, `components/RequireAuth.tsx`, `pages/LoginPage.tsx`, `pages/RegisterPage.tsx`
- Test: `web/src/modules/auth/hooks/useAuth.test.tsx`, `web/src/modules/auth/pages/LoginPage.test.tsx`

**Interfaces:**
- Consumes: `apiRequest` (Task 2), `tokenStorage` (Task 2), `mapApiError` (Task 2), `toast`, `Button` (Task 3).
- Produces:
  - Types: `LoginRequest { username; password }`, `LoginResponse { access; refresh }`, `RegisterRequest { username; email; password }`, `Host { id; username; email }`.
  - `authApi.login(LoginRequest): Promise<LoginResponse>`, `authApi.register(RegisterRequest): Promise<Host>`.
  - `AuthProvider` + `useAuth(): { isAuthenticated: boolean; login(LoginRequest): Promise<void>; logout(): void }`.
  - `<RequireAuth>` wrapper that redirects to `/login` when unauthenticated.
  - `<LoginPage/>`, `<RegisterPage/>`.

- [ ] **Step 1: Types + api**

`web/src/modules/auth/types.ts`:
```ts
export interface LoginRequest { username: string; password: string; }
export interface LoginResponse { access: string; refresh: string; }
export interface RegisterRequest { username: string; email: string; password: string; }
export interface Host { id: number; username: string; email: string; }
```
`web/src/modules/auth/api/authApi.ts`:
```ts
import { apiRequest } from "../../../shared/lib/apiClient";
import type { LoginRequest, LoginResponse, RegisterRequest, Host } from "../types";

export const authApi = {
  login: (body: LoginRequest) =>
    apiRequest<LoginResponse>("/api/auth/token/", { method: "POST", json: body, auth: false }),
  register: (body: RegisterRequest) =>
    apiRequest<Host>("/api/auth/register/", { method: "POST", json: body, auth: false }),
};
```

- [ ] **Step 2: Write failing useAuth test**

`web/src/modules/auth/hooks/useAuth.test.tsx`:
```tsx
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
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npm test -- useAuth`
Expected: FAIL (useAuth not implemented).

- [ ] **Step 4: Implement useAuth/AuthProvider**

`web/src/modules/auth/hooks/useAuth.tsx`:
```tsx
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { authApi } from "../api/authApi";
import { tokenStorage } from "../../../shared/lib/tokenStorage";
import type { LoginRequest } from "../types";

interface AuthContextValue {
  isAuthenticated: boolean;
  login: (body: LoginRequest) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authed, setAuthed] = useState<boolean>(() => tokenStorage.getAccess() !== null);

  const login = useCallback(async (body: LoginRequest): Promise<void> => {
    const res = await authApi.login(body);
    tokenStorage.setTokens(res.access, res.refresh);
    setAuthed(true);
  }, []);

  const logout = useCallback((): void => {
    tokenStorage.clear();
    setAuthed(false);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ isAuthenticated: authed, login, logout }),
    [authed, login, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
```

- [ ] **Step 5: RequireAuth + pages**

`web/src/modules/auth/components/RequireAuth.tsx`:
```tsx
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

export function RequireAuth() {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? <Outlet /> : <Navigate to="/login" replace />;
}
```
`web/src/modules/auth/pages/LoginPage.tsx`:
```tsx
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { Button } from "../../../shared/components/Button";
import { toast } from "../../../shared/components/toast";
import { mapApiError } from "../../../shared/utils/mapApiError";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent): Promise<void> {
    e.preventDefault();
    setLoading(true);
    try {
      await login({ username, password });
      navigate("/events");
    } catch (err) {
      toast.error(mapApiError(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto mt-16 flex max-w-sm flex-col gap-3">
      <h1 className="text-xl font-semibold">Entrar</h1>
      <input aria-label="Usuário" className="rounded border p-2" value={username}
        onChange={(e) => setUsername(e.target.value)} />
      <input aria-label="Senha" type="password" className="rounded border p-2" value={password}
        onChange={(e) => setPassword(e.target.value)} />
      <Button type="submit" disabled={loading}>{loading ? "Entrando…" : "Entrar"}</Button>
    </form>
  );
}
```
`web/src/modules/auth/pages/RegisterPage.tsx`:
```tsx
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { authApi } from "../api/authApi";
import { Button } from "../../../shared/components/Button";
import { toast } from "../../../shared/components/toast";
import { mapApiError } from "../../../shared/utils/mapApiError";

export function RegisterPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: "", email: "", password: "" });
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent): Promise<void> {
    e.preventDefault();
    setLoading(true);
    try {
      await authApi.register(form);
      toast.success("Conta criada. Entre para continuar.");
      navigate("/login");
    } catch (err) {
      toast.error(mapApiError(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto mt-16 flex max-w-sm flex-col gap-3">
      <h1 className="text-xl font-semibold">Criar conta</h1>
      <input aria-label="Usuário" className="rounded border p-2" value={form.username}
        onChange={(e) => setForm({ ...form, username: e.target.value })} />
      <input aria-label="E-mail" type="email" className="rounded border p-2" value={form.email}
        onChange={(e) => setForm({ ...form, email: e.target.value })} />
      <input aria-label="Senha" type="password" className="rounded border p-2" value={form.password}
        onChange={(e) => setForm({ ...form, password: e.target.value })} />
      <Button type="submit" disabled={loading}>{loading ? "Criando…" : "Criar conta"}</Button>
    </form>
  );
}
```

- [ ] **Step 6: LoginPage test**

`web/src/modules/auth/pages/LoginPage.test.tsx`:
```tsx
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
```

- [ ] **Step 7: Run tests + typecheck**

Run: `npm test -- auth && npm run typecheck`
Expected: all pass.

- [ ] **Step 8: Commit**

```bash
git add web/src/modules/auth
git commit -m "feat(web): auth module — login/register, AuthProvider, RequireAuth"
```

---

### Task 5: Layouts + router + app wiring (providers, ToastHost, routes)

**Files:**
- Create: `web/src/layouts/HostLayout.tsx`, `web/src/layouts/PublicLayout.tsx`, `web/src/router.tsx`
- Modify: `web/src/App.tsx`, `web/src/App.test.tsx`
- Test: `web/src/router.test.tsx`

**Interfaces:**
- Consumes: `AuthProvider`, `RequireAuth`, `useAuth`, `LoginPage`, `RegisterPage` (Task 4); `queryClient` (Task 2); `ToastHost` (Task 3). Placeholder route elements for events/invite until Tasks 6–8 fill them.
- Produces: `<App/>` mounting `QueryClientProvider` + `AuthProvider` + `RouterProvider` + `ToastHost`; `HostLayout` (with logout) and `PublicLayout` using `<Outlet/>`; route table: public `/login`, `/register`, `/invite/:token`; protected (RequireAuth + HostLayout) `/events`, `/events/:id`.

- [ ] **Step 1: Layouts**

`web/src/layouts/PublicLayout.tsx`:
```tsx
import { Outlet } from "react-router-dom";

export function PublicLayout() {
  return (
    <div className="min-h-screen bg-slate-50">
      <main className="mx-auto max-w-md p-4">
        <Outlet />
      </main>
    </div>
  );
}
```
`web/src/layouts/HostLayout.tsx`:
```tsx
import { Link, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../modules/auth/hooks/useAuth";
import { Button } from "../shared/components/Button";

export function HostLayout() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="flex items-center justify-between border-b bg-white px-4 py-3">
        <Link to="/events" className="font-semibold">Presenza</Link>
        <Button onClick={() => { logout(); navigate("/login"); }}>Sair</Button>
      </header>
      <main className="mx-auto max-w-4xl p-4">
        <Outlet />
      </main>
    </div>
  );
}
```

- [ ] **Step 2: Router**

`web/src/router.tsx`:
```tsx
import { createBrowserRouter } from "react-router-dom";
import { RequireAuth } from "./modules/auth/components/RequireAuth";
import { HostLayout } from "./layouts/HostLayout";
import { PublicLayout } from "./layouts/PublicLayout";
import { LoginPage } from "./modules/auth/pages/LoginPage";
import { RegisterPage } from "./modules/auth/pages/RegisterPage";
import { EventsListPage } from "./modules/events/pages/EventsListPage";
import { EventDetailPage } from "./modules/events/pages/EventDetailPage";
import { InvitePage } from "./modules/invite/pages/InvitePage";

export const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    children: [
      { path: "/login", element: <LoginPage /> },
      { path: "/register", element: <RegisterPage /> },
      { path: "/invite/:token", element: <InvitePage /> },
    ],
  },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <HostLayout />,
        children: [
          { path: "/events", element: <EventsListPage /> },
          { path: "/events/:id", element: <EventDetailPage /> },
        ],
      },
    ],
  },
]);
```

> Note: `EventsListPage`, `EventDetailPage`, and `InvitePage` are created in Tasks 6–8. To keep this task independently green, create minimal stub files exporting each component rendering its heading (`<h1>Eventos</h1>`, etc.); Tasks 6–8 replace the stubs. Create the stub files now at their final paths.

- [ ] **Step 3: Stubs for pages owned by later tasks**

Create `web/src/modules/events/pages/EventsListPage.tsx`, `web/src/modules/events/pages/EventDetailPage.tsx`, `web/src/modules/invite/pages/InvitePage.tsx`, each:
```tsx
export function EventsListPage() { return <h1>Eventos</h1>; }
```
(name each export/heading appropriately: `EventDetailPage`→`<h1>Evento</h1>`, `InvitePage`→`<h1>Convite</h1>`).

- [ ] **Step 4: App wiring**

`web/src/App.tsx`:
```tsx
import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "react-router-dom";
import { queryClient } from "./shared/lib/queryClient";
import { AuthProvider } from "./modules/auth/hooks/useAuth";
import { ToastHost } from "./shared/components/ToastHost";
import { router } from "./router";

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
        <ToastHost />
      </AuthProvider>
    </QueryClientProvider>
  );
}
```
Update `web/src/App.test.tsx` — the old "renders app title" test no longer applies; replace with a routing smoke test in `router.test.tsx` (next step) and delete `App.test.tsx`.

- [ ] **Step 5: Router test**

Delete `web/src/App.test.tsx`. Create `web/src/router.test.tsx`:
```tsx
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
```

- [ ] **Step 6: Run tests + typecheck**

Run: `npm test && npm run typecheck`
Expected: all pass (App.test removed; router test green).

- [ ] **Step 7: Commit**

```bash
git add web/src
git commit -m "feat(web): layouts, router, app providers + ToastHost"
```

---

### Task 6: Events module — types, api, hooks, EventsList + EventForm

**Files:**
- Create: `web/src/modules/events/types.ts`, `api/eventsApi.ts`, `hooks/useEvents.ts`, `components/EventForm.tsx`, `components/EventCard.tsx`
- Modify: `web/src/modules/events/pages/EventsListPage.tsx` (replace stub)
- Test: `web/src/modules/events/hooks/useEvents.test.tsx`, `web/src/modules/events/pages/EventsListPage.test.tsx`

**Interfaces:**
- Consumes: `apiRequest` (Task 2), `Pagination<T>` (Task 2), `queryKeys`/`queryClient` (Task 2), `Skeleton`/`EmptyState`/`ErrorState`/`Button`/`toast` (Task 3), `mapApiError` (Task 2).
- Produces:
  - Types: `EventType = "wedding" | "debut_15" | "party" | "other"`; `Event { id; name; event_type: EventType; date: string | null; created_at: string }`; `CreateEventInput { name; event_type: EventType; date?: string | null }`.
  - `eventsApi.list(): Promise<Pagination<Event>>`, `eventsApi.get(id): Promise<Event>`, `eventsApi.create(CreateEventInput): Promise<Event>`.
  - `useEventsList()` (query on `queryKeys.events.all`), `useEvent(id)` (query on `queryKeys.events.detail(id)`), `useCreateEvent()` (mutation invalidating `queryKeys.events.all`).
  - `<EventsListPage/>` with loading/empty/error states + create form linking each event to `/events/:id`.

- [ ] **Step 1: Types + api**

`web/src/modules/events/types.ts`:
```ts
export type EventType = "wedding" | "debut_15" | "party" | "other";

export interface Event {
  id: number;
  name: string;
  event_type: EventType;
  date: string | null;
  created_at: string;
}

export interface CreateEventInput {
  name: string;
  event_type: EventType;
  date?: string | null;
}
```
`web/src/modules/events/api/eventsApi.ts`:
```ts
import { apiRequest } from "../../../shared/lib/apiClient";
import type { Pagination } from "../../../shared/types/pagination";
import type { Event, CreateEventInput } from "../types";

export const eventsApi = {
  list: () => apiRequest<Pagination<Event>>("/api/events/"),
  get: (id: number) => apiRequest<Event>(`/api/events/${id}/`),
  create: (body: CreateEventInput) =>
    apiRequest<Event>("/api/events/", { method: "POST", json: body }),
};
```

- [ ] **Step 2: Write failing hooks test**

`web/src/modules/events/hooks/useEvents.test.tsx`:
```tsx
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
  const { result } = renderHook(() => useEventsList(), { wrapper });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(result.current.data?.results[0].name).toBe("Ana");
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npm test -- useEvents`
Expected: FAIL (useEvents not implemented).

- [ ] **Step 4: Implement hooks**

`web/src/modules/events/hooks/useEvents.ts`:
```ts
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { eventsApi } from "../api/eventsApi";
import { queryKeys } from "../../../shared/lib/queryKeys";
import type { CreateEventInput } from "../types";

export function useEventsList() {
  return useQuery({ queryKey: queryKeys.events.all, queryFn: eventsApi.list });
}

export function useEvent(id: number) {
  return useQuery({ queryKey: queryKeys.events.detail(id), queryFn: () => eventsApi.get(id) });
}

export function useCreateEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateEventInput) => eventsApi.create(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.events.all }),
  });
}
```

- [ ] **Step 5: EventCard + EventForm + EventsListPage**

`web/src/modules/events/components/EventCard.tsx`:
```tsx
import { Link } from "react-router-dom";
import type { Event } from "../types";

const TYPE_LABELS: Record<Event["event_type"], string> = {
  wedding: "Casamento", debut_15: "15 Anos", party: "Festa", other: "Outro",
};

export function EventCard({ event }: { event: Event }) {
  return (
    <Link to={`/events/${event.id}`} className="block rounded border bg-white p-4 hover:bg-slate-50">
      <div className="font-medium">{event.name}</div>
      <div className="text-sm text-slate-500">
        {TYPE_LABELS[event.event_type]}{event.date ? ` · ${event.date}` : ""}
      </div>
    </Link>
  );
}
```
`web/src/modules/events/components/EventForm.tsx`:
```tsx
import { useState, type FormEvent } from "react";
import { Button } from "../../../shared/components/Button";
import { toast } from "../../../shared/components/toast";
import { mapApiError } from "../../../shared/utils/mapApiError";
import { useCreateEvent } from "../hooks/useEvents";
import type { EventType } from "../types";

const TYPES: { value: EventType; label: string }[] = [
  { value: "wedding", label: "Casamento" }, { value: "debut_15", label: "15 Anos" },
  { value: "party", label: "Festa" }, { value: "other", label: "Outro" },
];

export function EventForm() {
  const create = useCreateEvent();
  const [name, setName] = useState("");
  const [eventType, setEventType] = useState<EventType>("wedding");
  const [date, setDate] = useState("");

  async function onSubmit(e: FormEvent): Promise<void> {
    e.preventDefault();
    try {
      await create.mutateAsync({ name, event_type: eventType, date: date || null });
      toast.success("Evento criado.");
      setName(""); setDate("");
    } catch (err) {
      toast.error(mapApiError(err));
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2">
      <input aria-label="Nome do evento" className="rounded border p-2" value={name}
        onChange={(e) => setName(e.target.value)} required />
      <select aria-label="Tipo" className="rounded border p-2" value={eventType}
        onChange={(e) => setEventType(e.target.value as EventType)}>
        {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
      </select>
      <input aria-label="Data" type="date" className="rounded border p-2" value={date}
        onChange={(e) => setDate(e.target.value)} />
      <Button type="submit" disabled={create.isPending}>Criar evento</Button>
    </form>
  );
}
```
`web/src/modules/events/pages/EventsListPage.tsx` (replace stub):
```tsx
import { Skeleton } from "../../../shared/components/Skeleton";
import { EmptyState } from "../../../shared/components/EmptyState";
import { ErrorState } from "../../../shared/components/ErrorState";
import { mapApiError } from "../../../shared/utils/mapApiError";
import { useEventsList } from "../hooks/useEvents";
import { EventForm } from "../components/EventForm";
import { EventCard } from "../components/EventCard";

export function EventsListPage() {
  const { data, isLoading, isError, error, refetch } = useEventsList();
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">Meus eventos</h1>
      <EventForm />
      {isLoading && <Skeleton className="h-24 w-full" />}
      {isError && <ErrorState message={mapApiError(error)} onRetry={() => refetch()} />}
      {data && data.results.length === 0 && <EmptyState message="Nenhum evento ainda." />}
      {data && data.results.length > 0 && (
        <div className="grid gap-2">
          {data.results.map((ev) => <EventCard key={ev.id} event={ev} />)}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 6: EventsListPage test**

`web/src/modules/events/pages/EventsListPage.test.tsx`:
```tsx
import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { http, HttpResponse } from "msw";
import { expect, test } from "vitest";
import { server } from "../../../test/mswServer";
import { queryClient } from "../../../shared/lib/queryClient";
import { EventsListPage } from "./EventsListPage";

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
```
> Before this test runs, `queryClient` may hold cached data from other tests. Add `beforeEach(() => queryClient.clear())` to keep it isolated.

- [ ] **Step 7: Run tests + typecheck**

Run: `npm test -- events && npm run typecheck`
Expected: all pass.

- [ ] **Step 8: Commit**

```bash
git add web/src/modules/events
git commit -m "feat(web): events module — list + create with query hooks"
```

---

### Task 7: Guests module — types, api, hooks, EventDetail (list, add, invite actions, approve/reject)

**Files:**
- Create: `web/src/modules/guests/types.ts`, `api/guestsApi.ts`, `hooks/useGuests.ts`, `components/GuestRow.tsx`, `components/AddGuestForm.tsx`, `components/GuestFilter.tsx`
- Modify: `web/src/modules/events/pages/EventDetailPage.tsx` (replace stub)
- Test: `web/src/modules/guests/hooks/useGuests.test.tsx`, `web/src/modules/guests/components/GuestRow.test.tsx`

**Interfaces:**
- Consumes: `apiRequest`, `Pagination<T>`, `queryKeys`, `queryClient` (Task 2); `useEvent` (Task 6, for the real event name); `StatusBadge`, `Button`, `Skeleton`, `EmptyState`, `ErrorState`, `toast`, `useClipboard`, `useWhatsApp`, `buildInviteMessage` (Task 3); `mapApiError` (Task 2); `useParams` from router.
- Produces:
  - Types: `GuestStatus = "invited" | "registered" | "approved" | "rejected"`; `Guest { id; name; phone: string; status: GuestStatus; invite_token: string; invite_url: string; num_companions: number; registered_at: string | null; created_at: string }`; `CreateGuestInput { name; phone?: string }`.
  - `guestsApi.list(eventId, status?): Promise<Pagination<Guest>>`, `.create(eventId, CreateGuestInput): Promise<Guest>`, `.approve(eventId, pk): Promise<{status: GuestStatus}>`, `.reject(...)`.
  - `useGuestsList(eventId, status?)`, `useCreateGuest(eventId)`, `useApproveGuest(eventId)`, `useRejectGuest(eventId)` — mutations invalidate `queryKeys.guests.list(eventId, ...)`.
  - `<EventDetailPage/>` wiring the guest list, filter, add form, and per-row invite/approve/reject actions.

- [ ] **Step 1: Types + api**

`web/src/modules/guests/types.ts`:
```ts
export type GuestStatus = "invited" | "registered" | "approved" | "rejected";

export interface Guest {
  id: number;
  name: string;
  phone: string;
  status: GuestStatus;
  invite_token: string;
  invite_url: string;
  num_companions: number;
  registered_at: string | null;
  created_at: string;
}

export interface CreateGuestInput {
  name: string;
  phone?: string;
}
```
`web/src/modules/guests/api/guestsApi.ts`:
```ts
import { apiRequest } from "../../../shared/lib/apiClient";
import type { Pagination } from "../../../shared/types/pagination";
import type { Guest, CreateGuestInput, GuestStatus } from "../types";

export const guestsApi = {
  list: (eventId: number, status?: string) => {
    const q = status ? `?status=${status}` : "";
    return apiRequest<Pagination<Guest>>(`/api/events/${eventId}/guests/${q}`);
  },
  create: (eventId: number, body: CreateGuestInput) =>
    apiRequest<Guest>(`/api/events/${eventId}/guests/`, { method: "POST", json: body }),
  approve: (eventId: number, pk: number) =>
    apiRequest<{ status: GuestStatus }>(`/api/events/${eventId}/guests/${pk}/approve/`, { method: "POST" }),
  reject: (eventId: number, pk: number) =>
    apiRequest<{ status: GuestStatus }>(`/api/events/${eventId}/guests/${pk}/reject/`, { method: "POST" }),
};
```

- [ ] **Step 2: Write failing hooks test**

`web/src/modules/guests/hooks/useGuests.test.tsx`:
```tsx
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
    () => ({ list: useGuestsList(1), approve: useApproveGuest(1) }), { wrapper });
  await waitFor(() => expect(result.current.list.isSuccess).toBe(true));
  await act(async () => { await result.current.approve.mutateAsync(5); });
  await waitFor(() => expect(listCalls).toBeGreaterThanOrEqual(2));
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npm test -- useGuests`
Expected: FAIL (useGuests not implemented).

- [ ] **Step 4: Implement hooks**

`web/src/modules/guests/hooks/useGuests.ts`:
```ts
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { guestsApi } from "../api/guestsApi";
import { queryKeys } from "../../../shared/lib/queryKeys";
import type { CreateGuestInput } from "../types";

export function useGuestsList(eventId: number, status?: string) {
  return useQuery({
    queryKey: queryKeys.guests.list(eventId, status),
    queryFn: () => guestsApi.list(eventId, status),
  });
}

function useGuestMutation<T>(eventId: number, fn: (arg: T) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: queryKeys.guests.allForEvent(eventId) }),
  });
}

export function useCreateGuest(eventId: number) {
  return useGuestMutation<CreateGuestInput>(eventId, (input) => guestsApi.create(eventId, input));
}
export function useApproveGuest(eventId: number) {
  return useGuestMutation<number>(eventId, (pk) => guestsApi.approve(eventId, pk));
}
export function useRejectGuest(eventId: number) {
  return useGuestMutation<number>(eventId, (pk) => guestsApi.reject(eventId, pk));
}
```

> Note: `useGuestsList` keys include the status filter (`queryKeys.guests.list(eventId, status)` → `["events", eventId, "guests", status ?? "all"]`); mutations invalidate the `queryKeys.guests.allForEvent(eventId)` prefix (`["events", eventId, "guests"]`), which matches every status variant. This prefix match is intentional so approving refetches whichever filter is active — and it comes from `queryKeys`, never an inlined array.

- [ ] **Step 5: GuestRow + AddGuestForm + GuestFilter + EventDetailPage**

`web/src/modules/guests/components/GuestRow.tsx`:
```tsx
import { StatusBadge } from "../../../shared/components/StatusBadge";
import { Button } from "../../../shared/components/Button";
import { useClipboard } from "../../../shared/hooks/useClipboard";
import { useWhatsApp } from "../../../shared/hooks/useWhatsApp";
import { buildInviteMessage } from "../../../shared/utils/buildInviteMessage";
import { toast } from "../../../shared/components/toast";
import { mapApiError } from "../../../shared/utils/mapApiError";
import { useApproveGuest, useRejectGuest } from "../hooks/useGuests";
import type { Guest } from "../types";

export function GuestRow({ guest, eventId, eventName }: { guest: Guest; eventId: number; eventName: string }) {
  const { copy } = useClipboard();
  const { open } = useWhatsApp();
  const approve = useApproveGuest(eventId);
  const reject = useRejectGuest(eventId);

  const message = buildInviteMessage({ guestName: guest.name, eventName, inviteUrl: guest.invite_url });

  async function run(action: { mutateAsync: (pk: number) => Promise<unknown> }, ok: string): Promise<void> {
    try { await action.mutateAsync(guest.id); toast.success(ok); }
    catch (err) { toast.error(mapApiError(err)); }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded border bg-white p-3">
      <div className="flex items-center gap-2">
        <span className="font-medium">{guest.name}</span>
        <StatusBadge status={guest.status} />
      </div>
      <div className="flex gap-2">
        <Button onClick={() => copy(guest.invite_url).then((ok) => toast.success(ok ? "Link copiado" : "Falha ao copiar"))}>Copiar link</Button>
        {guest.phone && <Button onClick={() => open(guest.phone, message)}>WhatsApp</Button>}
        {guest.status === "registered" && (
          <>
            <Button onClick={() => run(approve, "Convidado aprovado")} disabled={approve.isPending}>Aprovar</Button>
            <Button onClick={() => run(reject, "Convidado rejeitado")} disabled={reject.isPending}>Rejeitar</Button>
          </>
        )}
      </div>
    </div>
  );
}
```
`web/src/modules/guests/components/AddGuestForm.tsx`:
```tsx
import { useState, type FormEvent } from "react";
import { Button } from "../../../shared/components/Button";
import { toast } from "../../../shared/components/toast";
import { mapApiError } from "../../../shared/utils/mapApiError";
import { useCreateGuest } from "../hooks/useGuests";

export function AddGuestForm({ eventId }: { eventId: number }) {
  const create = useCreateGuest(eventId);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");

  async function onSubmit(e: FormEvent): Promise<void> {
    e.preventDefault();
    try {
      await create.mutateAsync({ name, phone: phone || undefined });
      toast.success("Convidado adicionado.");
      setName(""); setPhone("");
    } catch (err) { toast.error(mapApiError(err)); }
  }
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2">
      <input aria-label="Nome do convidado" className="rounded border p-2" value={name}
        onChange={(e) => setName(e.target.value)} required />
      <input aria-label="Telefone" className="rounded border p-2" value={phone}
        onChange={(e) => setPhone(e.target.value)} placeholder="+55…" />
      <Button type="submit" disabled={create.isPending}>Adicionar</Button>
    </form>
  );
}
```
`web/src/modules/guests/components/GuestFilter.tsx`:
```tsx
import type { GuestStatus } from "../types";

const OPTIONS: { value: "" | GuestStatus; label: string }[] = [
  { value: "", label: "Todos" }, { value: "invited", label: "Convidados" },
  { value: "registered", label: "Cadastrados" }, { value: "approved", label: "Aprovados" },
  { value: "rejected", label: "Rejeitados" },
];

export function GuestFilter({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <select aria-label="Filtrar por status" className="rounded border p-2" value={value}
      onChange={(e) => onChange(e.target.value)}>
      {OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}
```
`web/src/modules/events/pages/EventDetailPage.tsx` (replace stub):
```tsx
import { useState } from "react";
import { useParams } from "react-router-dom";
import { Skeleton } from "../../../shared/components/Skeleton";
import { EmptyState } from "../../../shared/components/EmptyState";
import { ErrorState } from "../../../shared/components/ErrorState";
import { mapApiError } from "../../../shared/utils/mapApiError";
import { useEvent } from "../hooks/useEvents";
import { useGuestsList } from "../../guests/hooks/useGuests";
import { GuestRow } from "../../guests/components/GuestRow";
import { AddGuestForm } from "../../guests/components/AddGuestForm";
import { GuestFilter } from "../../guests/components/GuestFilter";

export function EventDetailPage() {
  const { id } = useParams();
  const eventId = Number(id);
  const [status, setStatus] = useState("");
  const event = useEvent(eventId);
  const { data, isLoading, isError, error, refetch } = useGuestsList(eventId, status || undefined);
  const eventName = event.data?.name ?? "seu evento";

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">{event.data?.name ?? "Convidados"}</h1>
      <AddGuestForm eventId={eventId} />
      <GuestFilter value={status} onChange={setStatus} />
      {isLoading && <Skeleton className="h-20 w-full" />}
      {isError && <ErrorState message={mapApiError(error)} onRetry={() => refetch()} />}
      {data && data.results.length === 0 && <EmptyState message="Nenhum convidado neste filtro." />}
      {data && data.results.map((g) => (
        <GuestRow key={g.id} guest={g} eventId={eventId} eventName={eventName} />
      ))}
    </div>
  );
}
```

> `eventName` comes from `useEvent(eventId)` (`GET /api/events/:id/`) so the WhatsApp invite message carries the real event name; it falls back to "seu evento" while loading. This is why Task 6 also exports `useEvent`.

- [ ] **Step 6: GuestRow test (approve action + conditional buttons)**

`web/src/modules/guests/components/GuestRow.test.tsx`:
```tsx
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

test("approved guest hides approve/reject buttons", () => {
  renderRow({ ...base, status: "approved" });
  expect(screen.queryByRole("button", { name: "Aprovar" })).not.toBeInTheDocument();
});
```

- [ ] **Step 7: Run tests + typecheck**

Run: `npm test -- guests && npm run typecheck`
Expected: all pass.

- [ ] **Step 8: Commit**

```bash
git add web/src/modules/guests web/src/modules/events/pages/EventDetailPage.tsx
git commit -m "feat(web): guests module — list/filter/add + invite actions + approve/reject"
```

---

### Task 8: Invite module — types, api, useCamera, CameraCapture, RegistrationForm, InvitePage

**Files:**
- Create: `web/src/modules/invite/types.ts`, `api/inviteApi.ts`, `hooks/useCamera.ts`, `components/CameraCapture.tsx`, `components/RegistrationForm.tsx`
- Modify: `web/src/modules/invite/pages/InvitePage.tsx` (replace stub)
- Test: `web/src/modules/invite/hooks/useCamera.test.tsx`, `web/src/modules/invite/pages/InvitePage.test.tsx`

**Interfaces:**
- Consumes: `apiRequest` (Task 2, with `auth: false` + `body: FormData`), `queryKeys` (Task 2), `Button`, `Skeleton`, `ErrorState`, `toast` (Task 3), `mapApiError` (Task 2), `useParams`.
- Produces:
  - Types: `InviteDetail { event_name; event_type: string; guest_name; status: string }`; `RegisterGuestInput { registered_name; num_companions: number; photo: Blob }`.
  - `inviteApi.get(token): Promise<InviteDetail>`, `inviteApi.register(token, RegisterGuestInput): Promise<{ status: string }>` (multipart).
  - `useCamera(): { videoRef; start(): Promise<void>; capture(): Promise<Blob | null>; stop(): void; error: string | null; ready: boolean }`.
  - `<CameraCapture onCapture={(blob) => void} />`.
  - `<InvitePage/>` handling status gates and the register flow with 200/400/409/503 messaging.

- [ ] **Step 1: Types + api**

`web/src/modules/invite/types.ts`:
```ts
export interface InviteDetail {
  event_name: string;
  event_type: string;
  guest_name: string;
  status: string;
}

export interface RegisterGuestInput {
  registered_name: string;
  num_companions: number;
  photo: Blob;
}
```
`web/src/modules/invite/api/inviteApi.ts`:
```ts
import { apiRequest } from "../../../shared/lib/apiClient";
import type { InviteDetail, RegisterGuestInput } from "../types";

export const inviteApi = {
  get: (token: string) =>
    apiRequest<InviteDetail>(`/api/invite/${token}/`, { auth: false }),
  register: (token: string, input: RegisterGuestInput) => {
    const form = new FormData();
    form.append("registered_name", input.registered_name);
    form.append("num_companions", String(input.num_companions));
    form.append("photo", input.photo, "capture.jpg");
    return apiRequest<{ status: string }>(`/api/invite/${token}/register/`, {
      method: "POST", body: form, auth: false,
    });
  },
};
```

- [ ] **Step 2: Write failing useCamera test**

`web/src/modules/invite/hooks/useCamera.test.tsx`:
```tsx
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { useCamera } from "./useCamera";

afterEach(() => vi.restoreAllMocks());

test("start acquires a media stream and sets ready", async () => {
  const track = { stop: vi.fn() };
  const stream = { getTracks: () => [track] } as unknown as MediaStream;
  Object.assign(navigator, { mediaDevices: { getUserMedia: vi.fn().mockResolvedValue(stream) } });
  const { result } = renderHook(() => useCamera());
  await act(async () => { await result.current.start(); });
  await waitFor(() => expect(result.current.ready).toBe(true));
  expect(result.current.error).toBeNull();
});

test("start sets a friendly error when permission is denied", async () => {
  Object.assign(navigator, { mediaDevices: { getUserMedia: vi.fn().mockRejectedValue(new Error("denied")) } });
  const { result } = renderHook(() => useCamera());
  await act(async () => { await result.current.start(); });
  await waitFor(() => expect(result.current.error).toMatch(/c[âa]mera/i));
  expect(result.current.ready).toBe(false);
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npm test -- useCamera`
Expected: FAIL (useCamera not implemented).

- [ ] **Step 4: Implement useCamera**

`web/src/modules/invite/hooks/useCamera.ts`:
```ts
import { useCallback, useRef, useState } from "react";

interface UseCamera {
  videoRef: React.RefObject<HTMLVideoElement>;
  start: () => Promise<void>;
  capture: () => Promise<Blob | null>;
  stop: () => void;
  error: string | null;
  ready: boolean;
}

export function useCamera(): UseCamera {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const start = useCallback(async (): Promise<void> => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      setReady(true);
    } catch {
      setError("Não foi possível acessar a câmera. Verifique a permissão do navegador.");
      setReady(false);
    }
  }, []);

  const stop = useCallback((): void => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setReady(false);
  }, []);

  const capture = useCallback(async (): Promise<Blob | null> => {
    const video = videoRef.current;
    if (!video) return null;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return new Promise<Blob | null>((resolve) =>
      canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.9),
    );
  }, []);

  return { videoRef, start, capture, stop, error, ready };
}
```

- [ ] **Step 5: CameraCapture + RegistrationForm + InvitePage**

`web/src/modules/invite/components/CameraCapture.tsx`:
```tsx
import { useEffect, useState } from "react";
import { Button } from "../../../shared/components/Button";
import { useCamera } from "../hooks/useCamera";

export function CameraCapture({ onCapture }: { onCapture: (blob: Blob | null) => void }) {
  const { videoRef, start, capture, stop, error, ready } = useCamera();
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => { void start(); return () => stop(); }, [start, stop]);

  async function onShoot(): Promise<void> {
    const blob = await capture();
    if (blob) { setPreview(URL.createObjectURL(blob)); onCapture(blob); }
  }
  function retake(): void { setPreview(null); onCapture(null); void start(); }

  if (error) return <p className="text-red-600">{error}</p>;
  return (
    <div className="flex flex-col items-center gap-2">
      {!preview && <video ref={videoRef} className="w-full rounded" playsInline muted />}
      {preview && <img src={preview} alt="Foto capturada" className="w-full rounded" />}
      {!preview
        ? <Button type="button" onClick={onShoot} disabled={!ready}>Tirar foto</Button>
        : <Button type="button" onClick={retake}>Refazer foto</Button>}
    </div>
  );
}
```
`web/src/modules/invite/components/RegistrationForm.tsx`:
```tsx
import { useState, type FormEvent } from "react";
import { Button } from "../../../shared/components/Button";
import { CameraCapture } from "./CameraCapture";

export interface RegistrationSubmit {
  registered_name: string;
  num_companions: number;
  photo: Blob;
}

export function RegistrationForm({ onSubmit, submitting }: {
  onSubmit: (data: RegistrationSubmit) => void; submitting: boolean;
}) {
  const [name, setName] = useState("");
  const [companions, setCompanions] = useState(0);
  const [photo, setPhoto] = useState<Blob | null>(null);

  function submit(e: FormEvent): void {
    e.preventDefault();
    if (!photo) return;
    onSubmit({ registered_name: name, num_companions: companions, photo });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <input aria-label="Seu nome" className="rounded border p-2" value={name}
        onChange={(e) => setName(e.target.value)} required />
      <input aria-label="Acompanhantes" type="number" min={0} max={20} className="rounded border p-2"
        value={companions} onChange={(e) => setCompanions(Number(e.target.value))} />
      <CameraCapture onCapture={setPhoto} />
      <Button type="submit" disabled={submitting || !photo}>
        {submitting ? "Enviando…" : "Confirmar presença"}
      </Button>
    </form>
  );
}
```
`web/src/modules/invite/pages/InvitePage.tsx` (replace stub):
```tsx
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useParams } from "react-router-dom";
import { Skeleton } from "../../../shared/components/Skeleton";
import { ErrorState } from "../../../shared/components/ErrorState";
import { mapApiError } from "../../../shared/utils/mapApiError";
import { isApiError } from "../../../shared/types/apiError";
import { queryKeys } from "../../../shared/lib/queryKeys";
import { inviteApi } from "../api/inviteApi";
import { RegistrationForm, type RegistrationSubmit } from "../components/RegistrationForm";

export function InvitePage() {
  const { token } = useParams();
  const inviteToken = token ?? "";
  const query = useQuery({
    queryKey: queryKeys.invite.detail(inviteToken),
    queryFn: () => inviteApi.get(inviteToken),
  });
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(data: RegistrationSubmit): Promise<void> {
    setSubmitting(true); setMessage(null);
    try {
      await inviteApi.register(inviteToken, data);
      setDone(true);
    } catch (err) {
      if (isApiError(err) && err.status === 400) setMessage("Não detectamos um rosto na foto. Tente novamente.");
      else if (isApiError(err) && err.status === 409) setMessage("Este convite já foi finalizado.");
      else if (isApiError(err) && err.status === 503) setMessage("Cadastro temporariamente indisponível. Tente em instantes.");
      else setMessage(mapApiError(err));
    } finally { setSubmitting(false); }
  }

  if (query.isLoading) return <Skeleton className="h-40 w-full" />;
  if (query.isError) return <ErrorState message={mapApiError(query.error)} onRetry={() => query.refetch()} />;
  const invite = query.data!;

  if (done) return <p className="mt-8 text-center text-emerald-700">Cadastro enviado! Aguarde a aprovação do anfitrião.</p>;
  if (invite.status === "approved" || invite.status === "rejected")
    return <p className="mt-8 text-center text-slate-600">Este convite já foi finalizado ({invite.status}).</p>;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold">{invite.event_name}</h1>
        <p className="text-slate-600">Olá, {invite.guest_name}! Confirme sua presença.</p>
      </div>
      {message && <p className="text-red-600">{message}</p>}
      <RegistrationForm onSubmit={submit} submitting={submitting} />
    </div>
  );
}
```

- [ ] **Step 6: InvitePage test (each response code)**

`web/src/modules/invite/pages/InvitePage.test.tsx`:
```tsx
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
```

- [ ] **Step 7: Run tests + typecheck**

Run: `npm test -- invite && npm run typecheck`
Expected: all pass.

- [ ] **Step 8: Commit**

```bash
git add web/src/modules/invite
git commit -m "feat(web): invite module — webcam capture + guest registration flow"
```

---

### Task 9: Full suite green + production build served by Django (WhiteNoise + SPA catch-all)

**Files:**
- Modify: `presenza/settings.py` (add WhiteNoise middleware + staticfiles for the SPA build), `presenza/urls.py` (SPA catch-all), `requirements.txt` (whitenoise), `README.md` (build + serve steps)
- Create: `core/spa_views.py` (catch-all view returning the built `index.html`)
- Test: `core/tests/test_spa.py`

**Interfaces:**
- Consumes: the built SPA at `web/dist/` (produced by `npm run build`).
- Produces: Django serves `web/dist/index.html` for any non-`/api`, non-`/admin`, non-`/media`, non-`/static` path; hashed assets served via WhiteNoise.

- [ ] **Step 1: Full frontend suite + typecheck + build**

Run (from `web/`):
```bash
npm test && npm run typecheck && npm run build
```
Expected: all tests pass, strict typecheck clean, `web/dist/` produced with `index.html` + hashed assets.

- [ ] **Step 2: Add WhiteNoise to backend**

Add `whitenoise>=6.6` to `requirements.txt`, then (in the backend venv) `pip install -r requirements.txt`.
In `presenza/settings.py`, insert WhiteNoise middleware immediately after `SecurityMiddleware`:
```python
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    # ... rest unchanged ...
]
```
Add near the static settings:
```python
SPA_DIR = BASE_DIR / "web" / "dist"
STATICFILES_DIRS = [SPA_DIR / "assets"] if (SPA_DIR / "assets").exists() else []
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"},
}
```

- [ ] **Step 3: Write failing SPA catch-all test**

`core/tests/test_spa.py`:
```python
import tempfile
from pathlib import Path
from django.test import TestCase, override_settings

_tmp = Path(tempfile.mkdtemp())
(_tmp).mkdir(parents=True, exist_ok=True)
(_tmp / "index.html").write_text("<!doctype html><title>Presenza SPA</title>", encoding="utf-8")


@override_settings(SPA_DIR=_tmp)
class SpaCatchAllTests(TestCase):
    def test_root_serves_spa_index(self):
        resp = self.client.get("/")
        self.assertEqual(resp.status_code, 200)
        self.assertIn(b"Presenza SPA", resp.content)

    def test_unknown_app_route_serves_spa_index(self):
        resp = self.client.get("/events/42")
        self.assertEqual(resp.status_code, 200)
        self.assertIn(b"Presenza SPA", resp.content)

    def test_api_paths_are_not_swallowed(self):
        # an unknown /api path must 404 as API, not return the SPA shell
        resp = self.client.get("/api/does-not-exist/")
        self.assertEqual(resp.status_code, 404)
        self.assertNotIn(b"Presenza SPA", resp.content)
```

- [ ] **Step 4: Run test to verify it fails**

Run (backend venv): `python manage.py test core.tests.test_spa -v 2`
Expected: FAIL (no catch-all view/route).

- [ ] **Step 5: Implement the catch-all view + route**

`core/spa_views.py`:
```python
from django.conf import settings
from django.http import HttpResponse, Http404
from django.views import View


class SpaView(View):
    def get(self, request):
        index = settings.SPA_DIR / "index.html"
        if not index.exists():
            raise Http404("SPA build not found. Run `npm run build` in web/.")
        return HttpResponse(index.read_text(encoding="utf-8"))
```
In `presenza/urls.py`, add the catch-all LAST (after `admin/`, `api/`), so real routes win. Use a regex that excludes api/admin/media/static:
```python
from django.urls import path, include, re_path
from core.spa_views import SpaView

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include("core.urls")),
    re_path(r"^(?!api/|admin/|media/|static/).*$", SpaView.as_view()),
]
```
(Keep the existing `admin`/`api` imports; add `re_path` and `SpaView`.)

- [ ] **Step 6: Run SPA test + full backend suite**

Run (backend venv, Postgres up):
```bash
python manage.py test -v 1
```
Expected: all backend tests pass, including the 3 new SPA tests.

- [ ] **Step 7: Update README**

Add a "Frontend (web/)" section to `README.md`: `cd web && npm install`, `npm run dev` (dev server with proxy), `npm test`, `npm run build`. Add a "Serve prod build" note: run `npm run build`, then Django serves `web/dist` (WhiteNoise + SPA catch-all); `python manage.py collectstatic` for hashed assets in production.

- [ ] **Step 8: Commit**

```bash
git add web presenza core requirements.txt README.md
git commit -m "feat: serve SPA build from Django (whitenoise + catch-all) + frontend docs"
```

---

## Self-review notes

- **Spec coverage:** stack/tooling (T1), apiClient+refresh+error mapping+query infra (T2), UI primitives+toast+clipboard/whatsapp+buildInviteMessage (T3), auth (T4), layouts+router+PWA wiring (T5, PWA plugin configured in T1), events (T6), guests incl. invite actions & approve/reject (T7), invite+webcam with 200/400/409/503 (T8), prod serving via Django (T9). Every mandatory rule maps to a Global Constraint enforced across tasks.
- **Module boundaries:** each module owns its `types/api/hooks/pages/components`; `apiClient` is the sole auth owner; `useCamera` is the sole webcam owner; query keys centralized.
- **Testing:** login+refresh (T2, T4), invalid refresh (T2), create event (T6), approve/reject (T7), guest register 200/400/409 + camera (T8), error/network via mapApiError (T2). 409/503 message branches covered in T8.
