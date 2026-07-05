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
  - Para convidados `registered`: botões **aprovar**/**rejeitar**. A mutação refaz a query da lista. *(Exibir a foto facial enviada ao anfitrião ficou fora deste plano — ver "Fora de escopo": exige rota de mídia autenticada para o dado biométrico. Hoje a aprovação é feita sem a foto.)*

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

## Arquitetura (modular)

Organização por módulo de domínio, cada um com suas próprias `pages`, `components`, `hooks`, `api` e `types`. Estrutura pensada para escalar para dezenas de módulos sem diretórios enormes.

```
web/src/
  modules/
    auth/      # Login, Register, useAuth, api/auth, types
    events/    # EventsList, EventDetail, hooks, api/events, types
    guests/    # GuestRow, aprovar/rejeitar, hooks, api/guests, types
    invite/    # InvitePage, CameraCapture, useCamera, api/invite, types
  shared/
    components/  # Skeletons, Toast host, StatusBadge, Button, EmptyState, ErrorState
    hooks/       # useClipboard, useWhatsApp (reutilizáveis entre módulos)
    lib/         # apiClient (fetch + Bearer + refresh), queryClient, queryKeys
    types/       # Pagination<T>, ApiError e tipos transversais
    utils/       # buildInviteMessage, mapApiError (status -> mensagem amigável)
  layouts/       # HostLayout, PublicLayout (usam <Outlet/>)
  router.tsx  main.tsx  App.tsx
  vite.config.ts   # proxy dev (/api, /media) + vite-plugin-pwa
```

`apiClient` isola toda a lógica de auth/refresh — nenhum outro arquivo a conhece. `useCamera` isola toda a lógica de webcam; `CameraCapture` só consome o hook. Cada componente com uma responsabilidade; presentação, lógica e acesso à API separados.

## Regras de implementação (obrigatórias)

**Qualidade de código**
- TypeScript em modo `strict`; proibido `any`.
- Composição sobre componentes gigantes; cada componente com uma única responsabilidade; DRY; SOLID quando aplicável.
- Componentes pequenos (evitar acima de ~200 linhas); sempre separar apresentação, lógica e acesso à API.
- Sem código morto, sem `TODO`, sem arquivos parcialmente implementados; todo código entregue funcional. Nomes descritivos; comentários só quando agregam.

**API**
- Um único `apiClient` que: anexa `Authorization: Bearer`; renova o access token em 401; repete a requisição original **uma única vez**; limpa tokens se o refresh falhar e redireciona para `/login`. Nenhum outro arquivo conhece a lógica de auth.

**React Query**
- Arquivo exclusivo `queryKeys.ts`. Nunca usar strings de cache espalhadas; sempre `invalidateQueries(queryKeys...)`.

**Hooks**
- Toda lógica reutilizável em hooks (`useCamera`, `useClipboard`, `useWhatsApp`, `useAuth`). Componentes apenas renderizam interface.

**Tipagem**
- Arquivos de tipos separados por recurso (`Event`, `Guest`, `Invite`, `Pagination<T>`, `LoginRequest`, `LoginResponse`). Não misturar interfaces dentro de componentes.

**Layouts**
- Layouts reutilizáveis `HostLayout` e `PublicLayout` usando `<Outlet/>`.

**Interface**
- Skeletons no carregamento; Toasts para sucesso/erro; estados de loading, empty e error em todas as telas.

**Webcam**
- Toda a captura dentro de `useCamera()`; `CameraCapture` só consome. Suporta: abrir câmera, capturar, refazer foto, cancelar.

**WhatsApp**
- Geração da mensagem de convite isolada em `buildInviteMessage()`; nunca concatenar mensagem direto no componente.

**Tratamento de erros**
- Helper único `mapApiError` padroniza respostas em mensagens amigáveis, cobrindo 400, 401, 403, 404, 409, 422, 500 e erro de rede.

**PWA**
- `vite-plugin-pwa` com `autoUpdate`; cache **apenas** do app-shell; **não** cachear `/api` nem armazenar respostas autenticadas.

## Testes

- **Vitest + React Testing Library + MSW**. Cobertura mínima dos fluxos críticos:
  - login; refresh de token (401 → refresh → repete); refresh inválido (limpa tokens → `/login`);
  - criar evento; aprovar convidado (atualiza a lista); rejeitar convidado;
  - cadastro do convidado com cada código de resposta (200/400/409/503);
  - câmera (`getUserMedia` mockado: capturar → blob → callback); erros da API e erro de rede via `mapApiError`.

## Fora de escopo (planos futuros)

- **Foto na aprovação + mídia autenticada** (follow-up prioritário): expor a foto no `GuestSerializer` + thumbnail no `GuestRow`, servida por uma rota de mídia **autenticada** (a foto facial é dado biométrico/LGPD — `/media/guest_photos/` hoje não tem auth nem é servida em prod). Foto e rota autenticada devem vir juntas, num plano próprio de backend+front.
- Disparo automático via WhatsApp Cloud API (recurso pago) — plano separado.
- Billing (por evento / mensal) — plano separado.
- Sync/uso offline de dados (além do precache do app-shell).
- Fallback de upload de arquivo quando a câmera é negada.
- Migração de token para cookie httpOnly.
- Polimento: `placeholderData`/`keepPreviousData` nas listas para evitar flicker do pager na troca de página.
