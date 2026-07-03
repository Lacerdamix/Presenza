# Presenza PWA — Design (dashboard do anfitrião + cadastro do convidado)

## Objetivo

Um PWA em React que consome a API Django REST já pronta (`/api/...`), cobrindo duas superfícies: o **dashboard do anfitrião** (autenticado) e a **página pública de cadastro do convidado** (com captura facial via webcam).

## Stack

- **Vite + React + TypeScript**, **Tailwind CSS**, **React Router**, **TanStack Query** (React Query).
- **Client da API**: wrapper fino sobre `fetch` (sem axios), com funções tipadas por recurso e hooks de query/mutation.
- **vite-plugin-pwa**: manifesto + instalável + precache do app-shell.
- **Testes**: Vitest + React Testing Library + MSW (mock da API).
- Novo diretório `web/` na raiz do repo. O backend Django não muda, exceto pela mudança pontual de servir o build (ver "Servir em produção").

## Sem CORS

- **Dev**: o Vite dev server (`localhost:5173`) faz **proxy** de `/api` e `/media` pro Django (`localhost:8000`). Nenhuma configuração de CORS.
- **Prod**: o Django serve o build do SPA na mesma origem. Nenhum `django-cors-headers`.

## API consumida (contrato já implementado no backend)

- `POST /api/auth/register/` → cria anfitrião `{username,email,password}`.
- `POST /api/auth/token/` → `{access, refresh}` (JWT SimpleJWT). `POST /api/auth/token/refresh/` → `{access}`.
- `GET/POST /api/events/`, `GET/PATCH/DELETE /api/events/<id>/` — escopado ao anfitrião, **paginado** (`{count, next, previous, results}`, page_size 50).
- `GET/POST /api/events/<id>/guests/?status=<s>` — lista/cria convidados; POST devolve `{... invite_token, invite_url}`.
- `POST /api/events/<id>/guests/<pk>/approve/` e `.../reject/` → `{status}`.
- `GET /api/invite/<token>/` (público) → `{event_name, event_type, guest_name, status}`.
- `POST /api/invite/<token>/register/` (público, multipart: `registered_name`, `num_companions`, `photo`) → 200 `{status}`; 400 sem rosto; 409 já finalizado; 503 backend facial indisponível.

Status do convidado: `invited`, `registered`, `approved`, `rejected`.

## Autenticação (dashboard)

- JWT `access`+`refresh` guardados em `localStorage`.
- O client da API anexa `Authorization: Bearer <access>`. Em **401**, tenta o refresh **uma vez**; se falhar, limpa os tokens e redireciona pro `/login`.
- `AuthContext` expõe `login`, `logout`, `isAuthenticated`. Rotas do dashboard são protegidas (redirecionam pro `/login` se não autenticado).
- Ressalva conhecida: `localStorage` tem exposição a XSS; migração pra cookie httpOnly fica para depois (exige mudança no backend). Aceitável para o MVP.

## Superfície 1 — Dashboard do anfitrião (autenticado)

Rotas e responsabilidades:
- `/login` — form de login; ao autenticar, guarda tokens e vai pra `/events`. (Cadastro de anfitrião pode ser um link para `/register` usando `POST /api/auth/register/`.)
- `/events` — lista paginada dos eventos do anfitrião; criar novo evento (nome, tipo, data).
- `/events/:id` — detalhe do evento:
  - Lista de convidados com filtro por status (`?status=`).
  - Adicionar convidado (nome, telefone) → recebe `invite_url`.
  - Por convidado: mostrar `invite_url` com botões **"copiar"** e **"WhatsApp"** (abre `https://wa.me/<phone>?text=<convite+link>`). *(Os 3 modos de envio do produto: link individual — aqui; link de grupo — compartilhar um link; disparo via API — plano pago futuro.)*
  - Para convidados `registered`: botões **aprovar**/**rejeitar** (mostra a foto enviada). A mutação refaz a query da lista.

## Superfície 2 — Cadastro do convidado (público, mobile-first)

- `/invite/:token` — `GET /api/invite/:token/` mostra nome do evento + nome do convidado.
  - Se status ∈ {`approved`, `rejected`}: mostra a mensagem de status (não permite recadastro).
  - Senão: formulário (`registered_name`, `num_companions`) + **captura facial**.
- Componente `CameraCapture`:
  - `getUserMedia({video: {facingMode: "user"}})` → preview `<video>` → botão "tirar foto" desenha frame no `<canvas>` → `canvas.toBlob(..., "image/jpeg")`.
  - Permite refazer a foto antes de enviar.
  - Trata ausência de permissão de câmera com mensagem clara (e fallback opcional para `<input type=file capture>` fica fora de escopo agora).
- Envio: `POST /api/invite/:token/register/` (multipart com o blob JPEG). Tratamento de resposta:
  - **200** → tela de sucesso ("cadastro enviado, aguarde aprovação").
  - **400** → "não detectamos um rosto na foto, tente novamente".
  - **409** → "este convite já foi finalizado".
  - **503** → "cadastro temporariamente indisponível, tente em instantes".

## Servir em produção (mudança pontual no backend)

- `npm run build` gera os estáticos do SPA numa pasta que o Django serve.
- Backend: adicionar **WhiteNoise** (assets com hash) + uma **view catch-all** que retorna o `index.html` do build para rotas que não começam com `/api`, `/admin` ou `/media`.
- Em dev o front roda com Vite; essa mudança de serving só afeta prod.

## Estrutura de arquivos (web/)

- `web/src/api/` — `client.ts` (fetch + tokens + refresh), `auth.ts`, `events.ts`, `guests.ts`, `invite.ts` (funções + hooks).
- `web/src/auth/` — `AuthContext.tsx`, storage de token, rota protegida.
- `web/src/pages/host/` — `Login`, `Register`, `EventsList`, `EventDetail`.
- `web/src/pages/invite/` — `InvitePage` (view + form + sucesso/erros).
- `web/src/components/` — compartilhados (`CameraCapture`, `GuestRow`, `StatusBadge`, etc.).
- `web/src/router.tsx`, `web/src/main.tsx`, `web/src/App.tsx`.
- `web/vite.config.ts` (proxy dev + plugin PWA), manifest + ícones.

Cada unidade com uma responsabilidade clara: o `client.ts` isola auth/refresh; os módulos de recurso isolam os endpoints; `CameraCapture` isola toda a lógica de webcam (mockável no teste).

## Testes

- **Vitest + RTL** para componentes e lógica; **MSW** para mockar a API (login, listas paginadas, aprovar, invite, register com 200/400/409/503).
- `CameraCapture`: `navigator.mediaDevices.getUserMedia` mockado; verifica captura → blob → callback de envio.
- Fluxos-chave testados: login+refresh em 401, criar evento, aprovar convidado atualiza a lista, cadastro do convidado com cada código de resposta.

## Fora de escopo (planos futuros)

- Disparo automático via WhatsApp Cloud API (recurso pago) — plano separado.
- Billing (por evento / mensal) — plano separado.
- Sync/uso offline de dados (além do precache do app-shell).
- Fallback de upload de arquivo quando a câmera é negada.
- Migração de token para cookie httpOnly.
