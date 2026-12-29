# AGENTS.md

Finance Tracker — Project Instructions

Global mentorship, executor, review, and T3 Code orchestration rules come from `~/ai-config/AGENTS.md` and `orchestrator/SKILL.md`. Do not duplicate or override them here.

## 1. Project Scope & Git Notes

- **Backend (`cmd/`, `internal/`, `migrations/`)**: Governed by global **Mentor Mode** (Go, SQL, migrations, architecture, and Go interview topics: GMP, GC, slices/maps, concurrency, `context` cancellation, `database/sql` pool, PostgreSQL indexing).
- **Frontend (`frontend/`)**: Governed by global **Executor Mode** (complete, production-grade React UI/UX implementation).
- **Worktrees & Isolation**: In T3 Code, isolate parallel delegates via `delegate_task` (`isolation: "worktree"`) with strict per-file ownership rather than spawning ad-hoc shell worktrees for subagents.
- **Note on `main` ref**: Until the root `main` binary is removed from git, disambiguate manual branch commands with `refs/heads/main`.
- **Gitignored local files**: `.env`, `.env.local`, and `.agents/` are gitignored and do not copy into new worktrees automatically — symlink or copy `.env` when running the Go server inside a worktree.

---

## 2. Commands

### Backend (Go 1.25)
- Run API server: `go run ./cmd/exp-api/main.go`
- Test all packages: `go test ./internal/...` (or `go test ./...`)
- Test single package: `go test ./internal/service/...`
- Test single case: `go test ./internal/service/ -run TestAdd`
- Race detector: `go test -race ./internal/...`
- Lint: `golangci-lint run`
- Tidy deps: `go mod tidy`

### Frontend (React 18 + Vite, run inside `frontend/`)
- Install & dev server (proxies `/api` -> `http://localhost:8080`): `npm install && npm run dev`
- Production build: `npm run build`
- Lint: `npm run lint`
- Visual E2E screenshots (`mobile-390` & `desktop-1440`): `npm run screenshots`
- Unit tests (Node test runner): `node --test src/utils/*.test.js`
- Elyx design previews & checks: `npm run elyx:css`, `npm run elyx:build`, `npm run elyx:check`

### Docker
- Run full stack: `docker compose up --build`
  - Services bind to loopback (`127.0.0.1`) for reverse-proxy TLS termination in prod: API `127.0.0.1:8081` (-> `:8080`), Frontend `127.0.0.1:3000` (-> `:80`), PostgreSQL 15 `127.0.0.1:5433` (-> `:5432`).

---

## 3. Environment Variables

Backend loads `.env.local` first, falling back to `.env`:
- `DBURL` *(required)*: PostgreSQL connection string.
- `JWT_SECRET` *(required)*: HMAC-SHA256 secret for signing session JWTs.
- `ALLOWED_ORIGINS` *(required)*: Comma-separated CORS origins.
- `HOST` *(optional)*: Server bind address (default `localhost:8080`).
- `RateURL` / `RateKey` *(optional)*: ExchangeRate-API base URL and API key (used by `ExchangeService` + 12h background `RateCache` with `RUB` base).
- `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`: Used by `docker-compose.yml`.

Frontend (`frontend/`):
- Uses same-origin relative `/api/...` paths by default (Vite dev proxy locally, nginx in prod). `VITE_API_URL` is an optional override only when frontend and backend live on different origins.

---

## 4. Architecture Context

### Backend (`cmd/exp-api`, `internal/`, `migrations/`)
- **Layers**: `transport` (Chi HTTP handlers, CORS/Auth/CSRF middleware, domain-to-HTTP mapping in `WriteError`) -> `service` (validation, business logic, `RateCache`, `TokenService`, `ParseQuickAdd`) -> `storage` (PostgreSQL via `database/sql` + `pgx/v5/stdlib`).
- **Domain models & errors**: Single source of truth in `internal/model/` (`Expense`, `User`, `Token`, `Analytics`, `Cursor`, `ResultPaginate`, sentinel errors).
- **Migrations**: `migrations/*.sql` embedded via `migrations/embed.go` and applied automatically on startup with `goose.Up` (`tzdata` embedded for Docker).
- **Authentication & CSRF (dual mode)**:
  1. **Browser session**: `httpOnly` `token` cookie (30-day HS256 JWT; `Secure` inferred from `X-Forwarded-Proto` / `r.TLS`, `SameSite=Lax`) + readable `csrf_token` cookie verified against `X-CSRF-Token` on mutating methods (`CSRFMiddleware`).
  2. **Personal API tokens** (iOS Shortcuts / automation): `Authorization: Bearer ft_<token>` (SHA-256 hash stored in `api_tokens`, soft-revoked via `revoked_at`, `last_used_at` updates throttled to 10m in SQL). Bearer auth bypasses CSRF, works on `/api/expenses*` and `POST /api/v1/quick-add` (plain-text `"500 кофе"`, 4 KiB limit), and is blocked (`403`) on `/api/v1/tokens*` via `RejectBearerAuth`.
- **Data & Query Invariants**:
  - Every expense/token query MUST be scoped by `user_id`.
  - `amount` is stored as integer rubles (no decimals).
  - Dates use `TIMESTAMPTZ` (`spent_at`, `created_at`); date aggregations accept an IANA `tz` query parameter and use index-friendly range bounds rather than wrapping `spent_at` in functions.
  - History uses keyset pagination ordered by `(spent_at DESC, id DESC)` backed by composite index `idx_expenses_user_id_spent_at_id`.
  - `/api/analytics` computes monthly/yearly/trend/insight aggregates in a single bounded PostgreSQL CTE snapshot (`internal/storage/analytics.go`).

### Frontend (`frontend/src/`)
- **Stack**: React 18 (JavaScript `.js`/`.jsx`, `@/` alias -> `src/`), React Router v6 (`/login`, `/register`, `/forgot-password`, protected `/*`), Tailwind CSS + CSS variables (`src/index.css`), shadcn-style UI primitives (`src/components/ui/*` with Radix Dialog/Slot + `vaul` Drawer via `ResponsiveSheet`, `cva`, `clsx`, `tailwind-merge`), `lucide-react`, `motion`, self-hosted `Manrope` font (`tabular-nums`), `vite-plugin-pwa`.
- **Shell & Design System**:
  - Adaptive dual layout in `App.jsx`: mobile app frame (`max-w-md`, `.mesh` gradient header under translucent status bar, `.sheet-flow` rounded top sheet, floating `BottomNav`, swipe navigation, `PullToRefresh`, custom `Numpad`) and desktop shell (`>=1024px`, `TopNav`, multi-column layout, modal dialogs).
  - Three `oklch` mesh gradient themes (`data-theme="a|b|c"` — Ocean, Sunset, Lavender) in `src/index.css` & `src/lib/theme.js`; semantic tokens (`--bg-surface`, `--text-primary`, `--accent`, `.hero`/`.on-navy`), `.num` (`tabular-nums`) for all monetary figures, and `prefers-reduced-motion` support.
- **API & Session State**:
  - Fetch wrapper in `src/api/api.js` sends `credentials: 'include'`, attaches `X-CSRF-Token` from `csrf_token` cookie on `POST`/`PATCH`/`DELETE`, enforces a 20s `AbortController` timeout, and dispatches `auth:unauthorized` on `401`.
  - `AuthContext` stores no token in JS; `localStorage` holds only non-sensitive `{ email, name }` UI metadata and cached view data (cleared via `cacheClear()` on logout / `401`).
