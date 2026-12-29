# Finance Tracker · указатель исходников

[Начать здесь (карта 8 досок)](00-Start-Here.md) · [Журнал проверок](PROGRESS.md)

Срез ветки `feat/infinite-scroll-history` от 25 декабря 2026 года, коммит `1476e7c06fb179fe4fa2a1fb4b290052fd089d8c`. Пути относятся к корню репозитория в этом срезе.

| Доска Excalidraw | Превью | Содержание |
| --- | --- | --- |
| [01-Overview-and-Infra.excalidraw](01-Overview-and-Infra.excalidraw) | [PNG](previews/01-Overview-and-Infra.png) | Обзор системы, Docker Compose, Nginx, порты и путь запроса |
| [02-Go-Backend.excalidraw](02-Go-Backend.excalidraw) | [PNG](previews/02-Go-Backend.png) | Запуск `main.go`, 4 слоя, ручной DI и обработка ошибок |
| [03-API-Endpoints.excalidraw](03-API-Endpoints.excalidraw) | [PNG](previews/03-API-Endpoints.png) | Все 19 маршрутов `chi` по группам доступа |
| [04-PostgreSQL-Schema.excalidraw](04-PostgreSQL-Schema.excalidraw) | [PNG](previews/04-PostgreSQL-Schema.png) | ER-схема, 5 миграций Goose, индексы, keyset и транзакции |
| [05-Authentication.excalidraw](05-Authentication.excalidraw) | [PNG](previews/05-Authentication.png) | Браузерный JWT Cookie + CSRF и Bearer API-токены |
| [06-Balance-and-Stats.excalidraw](06-Balance-and-Stats.excalidraw) | [PNG](previews/06-Balance-and-Stats.png) | «Баланс» (сумма трат), числовой пример, `RateCache`, `/analytics` |
| [07-Concurrency-and-Risks.excalidraw](07-Concurrency-and-Risks.excalidraw) | [PNG](previews/07-Concurrency-and-Risks.png) | Горутины, `RWMutex`, пул БД и 6 сценариев сбоев |
| [08-System-Design-Scale.excalidraw](08-System-Design-Scale.excalidraw) | [PNG](previews/08-System-Design-Scale.png) | SPOF, этапы роста `1k→100k` и PG Job Queue + Go Worker Pool |

## 01 · System Overview

### [01.1 · System Overview — C4 Context (Level 1)](previews/01-Overview-and-Infra.png)

- [`cmd/exp-api/main.go:24–99`](../../cmd/exp-api/main.go#L24-L99) — запуск API, подключение `RateCache` и маршрутов.
- [`frontend/src/App.jsx:24–32`](../../frontend/src/App.jsx#L24-L32) · [`150–164`](../../frontend/src/App.jsx#L150-L164) · [`258`](../../frontend/src/App.jsx#L258) — оболочка React SPA + PWA (mobile / desktop).
- [`internal/service/exchange_service.go:19–52`](../../internal/service/exchange_service.go#L19-L52) — клиент `ExchangeRate-API` (`http.Client{Timeout: 10s}`, `RateURL`, `RateKey`, `/latest/RUB`).
- [`internal/transport/quickadd_handler.go:26–49`](../../internal/transport/quickadd_handler.go#L26-L49) — машинный клиент (iOS Shortcuts, `text/plain` ≤ 4 KiB).
- [`internal/transport/token_handler.go:68–77`](../../internal/transport/token_handler.go#L68-L77) — `RejectBearerAuth` (403) для изоляции управления токенами.

### [01.2 · System Overview — C4 Containers (L2) и HTTP Roundtrip](previews/01-Overview-and-Infra.png)

- [`docker-compose.yml:1–59`](../../docker-compose.yml#L1-L59) — контейнеры `frontend`, `backend`, `postgres:15`, сеть `app-network`, loopback-порты и комментарии о внешнем `nginx`/TLS.
- [`frontend/nginx.conf:1–35`](../../frontend/nginx.conf#L1-L35) — статика и проксирование `/api/`.
- [`cmd/exp-api/main.go:72–99`](../../cmd/exp-api/main.go#L72-L99) — `chi.NewRouter`, `MyCors`, `RegisterRouteres`, `RegisterHandler`, `RateCache`.
- [`internal/transport/handler.go:95–115`](../../internal/transport/handler.go#L95-L115) · [`532–629`](../../internal/transport/handler.go#L532-L629) — сквозной HTTP roundtrip (`GET /api/expenses`).
- [`internal/storage/expense_page.go:10–64`](../../internal/storage/expense_page.go#L10-L64) — `FilteredExpenses`.

## 02 · Infrastructure

### [02.1 · Infrastructure — Сеть, VPS/TLS и Docker Compose](previews/01-Overview-and-Infra.png)

- [`docker-compose.yml:1–59`](../../docker-compose.yml#L1-L59) — порты `127.0.0.1:8081:8080`, `127.0.0.1:3000:80`, `127.0.0.1:5433:5432`, `depends_on: condition: service_healthy`, `pg_isready` (`5s/5s/retries:5`), том `postgres_data`, сеть `app-network` (`driver: bridge`), `restart: unless-stopped`, env `PORT=8080` и `HOST`.
- [`Dockerfile:1–12`](../../Dockerfile#L1-L12) — мультистейдж сборка `golang:1.25.7-alpine` → `alpine:latest` (`./finance-tracker`).
- [`frontend/Dockerfile:1–12`](../../frontend/Dockerfile#L1-L12) — мультистейдж сборка `node:22-alpine` (`npm ci && npm run build`) → `nginx:alpine`.
- [`internal/config/config.go:16–46`](../../internal/config/config.go#L16-L46) — `NewConfig()` читает `HOST` (default `localhost:8080`), не читает `PORT`.
- Ограничение: конфигурация внешнего VPS nginx / TLS в репозитории отсутствует.

### [02.2 · Infrastructure — Nginx Proxy, Dev Proxy и Обратный путь](previews/01-Overview-and-Infra.png)

- [`frontend/vite.config.js:15–17`](../../frontend/vite.config.js#L15-L17) — локальный dev proxy `/api` → `http://localhost:8080`.
- [`frontend/nginx.conf:1–35`](../../frontend/nginx.conf#L1-L35) — `resolver 127.0.0.11 valid=30s`, `location /api/ { set $backend http://backend:8080; proxy_pass $backend/api/; }`, заголовки `Cache-Control` для `/assets/` (`1y`, `immutable`), `/index.html`, `/sw.js`, `/registerSW.js`, SPA fallback `try_files`.
- [`internal/transport/user_handler.go:62–95`](../../internal/transport/user_handler.go#L62-L95) — `isRequestHTTPS()` проверяет первый `X-Forwarded-Proto` или `r.TLS` для флага `Secure` cookie.
- [`internal/transport/middleware.go:20–39`](../../internal/transport/middleware.go#L20-L39) — `MyCors` (`Access-Control-Allow-Origin`, `Credentials`, `Vary: Origin`).

## 04 · Go Backend Architecture

### [04.1 · Go Backend — Application Startup & Graceful Shutdown](previews/02-Go-Backend.png)

main, NewConfig, SetBaseFS, Up, ListenAndServe, Shutdown.

[`cmd/exp-api/main.go:24–107`](../../cmd/exp-api/main.go#L24-L107) · [`internal/config/config.go:16–46`](../../internal/config/config.go#L16-L46) · [`migrations/embed.go:5–6`](../../migrations/embed.go#L5-L6)

### [04.2 · Go Backend — Package Dependency Graph](previews/02-Go-Backend.png)

Импорты пакетов, ParseQuickAdd, SessionTime, pgx/stdlib, альтернативный FileStorage.

[`cmd/exp-api/main.go:3–22`](../../cmd/exp-api/main.go#L3-L22) · [`internal/transport/quickadd_handler.go:5–41`](../../internal/transport/quickadd_handler.go#L5-L41) · [`internal/transport/user_handler.go:109–118`](../../internal/transport/user_handler.go#L109-L118) · [`internal/storage/PostgresRepo.go:9`](../../internal/storage/PostgresRepo.go#L9) · [`internal/storage/file_storage.go:9–22`](../../internal/storage/file_storage.go#L9-L22) · [`internal/transport/quickadd_handler.go:4–5`](../../internal/transport/quickadd_handler.go#L4-L5) · [`internal/transport/user_handler.go:4`](../../internal/transport/user_handler.go#L4) · [`internal/service/service.go:4`](../../internal/service/service.go#L4) · [`internal/storage/PostgresRepo.go:4`](../../internal/storage/PostgresRepo.go#L4) · [`internal/config/config.go:4`](../../internal/config/config.go#L4)

### [04.3 · Go Backend — Dependency Injection (Владельцы и Интерфейсы)](previews/02-Go-Backend.png)

NewPostgresRepo, NewPostgresUserRepo, NewItemService, NewUserService, NewTokenService, NewRateCache, интерфейсы клиентов.

[`cmd/exp-api/main.go:57–90`](../../cmd/exp-api/main.go#L57-L90) · [`internal/storage/db.go:5–15`](../../internal/storage/db.go#L5-L15) · [`internal/transport/handler.go:15–44`](../../internal/transport/handler.go#L15-L44) · [`internal/service/service.go:10–31`](../../internal/service/service.go#L10-L31) · [`internal/service/user_service.go:13–24`](../../internal/service/user_service.go#L13-L24) · [`internal/service/token_service.go:17–30`](../../internal/service/token_service.go#L17-L30) · [`internal/service/rate_cache.go:11–20`](../../internal/service/rate_cache.go#L11-L20) · [`internal/transport/user_handler.go:17–28`](../../internal/transport/user_handler.go#L17-L28) · [`internal/transport/token_handler.go:17–29`](../../internal/transport/token_handler.go#L17-L29) · [`internal/service/exchange_service.go:13–25`](../../internal/service/exchange_service.go#L13-L25)

### [04.4 · Go Backend — Request Processing Pipeline (POST /api/expenses)](previews/02-Go-Backend.png)

NewExpenseRequest, PatchResponse, PostExpense, ValidateTitle, ValidateDate, Add, Expense.

[`internal/transport/handler.go:55–70`](../../internal/transport/handler.go#L55-L70) · [`140–164`](../../internal/transport/handler.go#L140-L164) · [`internal/service/service.go:34–89`](../../internal/service/service.go#L34-L89) · [`internal/storage/PostgresRepo.go:28–35`](../../internal/storage/PostgresRepo.go#L28-L35) · [`internal/model/expense.go:5–12`](../../internal/model/expense.go#L5-L12)

### [04.5 · Go Backend — Error Handling (SQL → Domain → HTTP)](previews/02-Go-Backend.png)

WriteError, CreateUser, Delete, Update, PatchExpenses, ParseQuickAdd.

[`internal/transport/ErrorHelpers.go:10–146`](../../internal/transport/ErrorHelpers.go#L10-L146) · [`internal/storage/UserRepo.go:12–22`](../../internal/storage/UserRepo.go#L12-L22) · [`internal/storage/PostgresRepo.go:58–89`](../../internal/storage/PostgresRepo.go#L58-L89) · [`internal/transport/handler.go:140–204`](../../internal/transport/handler.go#L140-L204) · [`internal/service/quickadd.go:12–32`](../../internal/service/quickadd.go#L12-L32) · [`internal/service/service.go:70–76`](../../internal/service/service.go#L70-L76) · [`118–122`](../../internal/service/service.go#L118-L122)

## 05 · Complete API Map

### [05.1 · Complete API Map — Chi Router и Публичные Auth (4/19)](previews/03-API-Endpoints.png)

- [`cmd/exp-api/main.go:79–86`](../../cmd/exp-api/main.go#L79-L86) — `chi.NewRouter()` (`:79`), `r.Use(transport.MyCors(...))`, вызовы `h.RegisterRouteres`, `uh.RegisterHandler`, `th.RegisterHandler`.
- [`internal/transport/middleware.go:20–39`](../../internal/transport/middleware.go#L20-L39) — `MyCors`, перехват `OPTIONS` → `200 OK`.
- [`internal/transport/handler.go:117–138`](../../internal/transport/handler.go#L117-L138) — незарегистрированный метод `Handler.Expenses` (`ItemService.List`).
- [`internal/transport/user_handler.go:30–35`](../../internal/transport/user_handler.go#L30-L35) — регистрация 4 публичных маршрутов:
  - `POST /api/register` → `Register` (`:138`) → `UserService.CreateUser` ([`internal/service/user_service.go:27`](../../internal/service/user_service.go#L27)) → `PostgresRepo.CreateUser` ([`internal/storage/UserRepo.go:12`](../../internal/storage/UserRepo.go#L12), таблица `users`).
  - `POST /api/login` → `Login` (`:168`) → `UserService.Login` (`:54`) → `GetUserByEmail` ([`internal/storage/UserRepo.go:25`](../../internal/storage/UserRepo.go#L25), таблица `users`).
  - `POST /api/logout` → `Logout` (`:194`, без SQL, сброс cookies).
  - `POST /api/auth/forgot-password` → `ForgotPassword` (`:124`, заглушка, 200 OK, без SQL).

### [05.2 · Complete API Map — Personal API Tokens (3/19)](previews/03-API-Endpoints.png)

- [`internal/transport/token_handler.go:57–77`](../../internal/transport/token_handler.go#L57-L77) — `RejectBearerAuth` (403 `TOKEN_AUTH_NOT_ALLOWED`) → `AuthMiddleware` (401) → `CSRFMiddleware` (403).
- Маршруты группы `th.RegisterHandler`:
  - `POST /api/v1/tokens` → `TokenHandler.Create` (`:80`) → `TokenService.Generate` ([`internal/service/token_service.go:41`](../../internal/service/token_service.go#L41)) → `PostgresRepo.Create` ([`internal/storage/token_repo.go:33`](../../internal/storage/token_repo.go#L33), `api_tokens`).
  - `GET /api/v1/tokens` → `TokenHandler.List` (`:118`) → `TokenService.List` (`:78`) → `PostgresRepo.ListByUser` (`:62`, включая отозванные).
  - `DELETE /api/v1/tokens/{id}` → `TokenHandler.Revoke` (`:140`) → `TokenService.Revoke` (`:82`) → `PostgresRepo.Revoke` (`:94`, `UPDATE revoked_at = now()`).

### [05.3 · Complete API Map — Expenses Write & Quick-Add (5/19)](previews/03-API-Endpoints.png)

- [`internal/transport/handler.go:95–115`](../../internal/transport/handler.go#L95-L115) — группа `h.RegisterRouteres` (`AuthMiddleware` → `CSRFMiddleware`).
- Маршруты записи:
  - `POST /api/expenses` → `PostExpense` (`:140`) → `ItemService.Add` ([`internal/service/service.go:70`](../../internal/service/service.go#L70)) → `PostgresRepo.Add` ([`internal/storage/PostgresRepo.go:28`](../../internal/storage/PostgresRepo.go#L28)).
  - `POST /api/v1/quick-add` → `QuickAdd` ([`internal/transport/quickadd_handler.go:26`](../../internal/transport/quickadd_handler.go#L26), `MaxBytesReader` 4 KiB) → `ParseQuickAdd` ([`internal/service/quickadd.go:12`](../../internal/service/quickadd.go#L12)) → `ItemService.Add`.
  - `PATCH /api/expenses/{id}` → `PatchExpenses` (`:189`) → `ItemService.Update` ([`internal/service/service.go:104`](../../internal/service/service.go#L104)) → `PostgresRepo.Update` ([`internal/storage/PostgresRepo.go:71`](../../internal/storage/PostgresRepo.go#L71)).
  - `DELETE /api/expenses/{id}` → `DeleteExpenses` (`:166`) → `ItemService.Delete` ([`internal/service/service.go:95`](../../internal/service/service.go#L95)) → `PostgresRepo.Delete` ([`internal/storage/PostgresRepo.go:58`](../../internal/storage/PostgresRepo.go#L58)).
  - `POST /api/expenses/clear` → `Clear` (`:220`) → `ItemService.Clear` ([`internal/service/service.go:132`](../../internal/service/service.go#L132)) → `PostgresRepo.Clear` ([`internal/storage/PostgresRepo.go:91`](../../internal/storage/PostgresRepo.go#L91)).
- [`internal/transport/ErrorHelpers.go:10–146`](../../internal/transport/ErrorHelpers.go#L10-L146) — отсутствие ветки для `model.ErrZeroAmount` (500), сырые ошибки декодирования JSON/Atoi (500).

### [05.4 · Complete API Map — Read, Pagination & Reports (5/19)](previews/03-API-Endpoints.png)

- Маршруты чтения (`h.RegisterRouteres`, `CSRFMiddleware` пропускает GET без сравнения токенов):
  - `GET /api/expenses` → `Paginate` ([`internal/transport/handler.go:532`](../../internal/transport/handler.go#L532)) → `ItemService.Paginate` ([`internal/service/service.go:170`](../../internal/service/service.go#L170)) / `FilteredExpenses` (`:195`) → `PostgresRepo.FilteredExpenses` ([`internal/storage/expense_page.go:10`](../../internal/storage/expense_page.go#L10)).
  - `GET /api/expenses/daily` → `DailyTotal` ([`internal/transport/handler.go:307`](../../internal/transport/handler.go#L307)) → `ItemService.DailyTotal` (`:143`) или `DailyRange` (`:214`, ≤ 367×24 ч) → `PostgresRepo.DailyTotal` (`:110`) / `DailyRange` ([`internal/storage/analytics.go:114`](../../internal/storage/analytics.go#L114)).
  - `GET /api/expenses/top` → `TopExpenses` ([`internal/transport/handler.go:379`](../../internal/transport/handler.go#L379)) → `ItemService.TopExpenses` (`:151`) → `PostgresRepo.TopExpenses` (`:132`).
  - `GET /api/stats` → `Stats` ([`internal/transport/handler.go:433`](../../internal/transport/handler.go#L433)) → `DailyTotal`, `TopExpenses`, `Summary`×2, `AvgPerDay` ([`internal/service/service.go:163`](../../internal/service/service.go#L163)).
  - `GET /api/analytics` → `Analytics` ([`internal/transport/handler.go:630`](../../internal/transport/handler.go#L630)) → `ItemService.Analytics` (`:182`) → `PostgresRepo.Analytics` ([`internal/storage/analytics.go:80`](../../internal/storage/analytics.go#L80)).

### [05.5 · Complete API Map — Summary, Rate и Сводная матрица (19/19)](previews/03-API-Endpoints.png)

- Маршруты с `RateCache`:
  - `GET /api/expenses/summary` → `Summary` ([`internal/transport/handler.go:237`](../../internal/transport/handler.go#L237)) → `ItemService.Summary` ([`internal/service/service.go:136`](../../internal/service/service.go#L136)) → `PostgresRepo.Summary` ([`internal/storage/PostgresRepo.go:99`](../../internal/storage/PostgresRepo.go#L99)), затем `RateCache.GetRate` ([`internal/service/rate_cache.go:37`](../../internal/service/rate_cache.go#L37)).
  - `GET /api/rate` → `Rate` ([`internal/transport/handler.go:277`](../../internal/transport/handler.go#L277)) → `RateCache.GetRate` ([`internal/service/rate_cache.go:37`](../../internal/service/rate_cache.go#L37), без SQL для курсов).

## 06 · PostgreSQL Architecture

### [06.1 · PostgreSQL — Полная ER-диаграмма (после 5 Up-миграций)](previews/04-PostgreSQL-Schema.png)

CREATE TABLE, конвертация created_at, spent_at, ключи и ограничения после Up.

[`migrations/00001_init.sql:7–25`](../../migrations/00001_init.sql#L7-L25) · [`migrations/00002_add_spent_at.sql:16–42`](../../migrations/00002_add_spent_at.sql#L16-L42) · [`migrations/00003_api_tokens.sql:7–30`](../../migrations/00003_api_tokens.sql#L7-L30) · [`migrations/00004_user_constraints.sql:4–18`](../../migrations/00004_user_constraints.sql#L4-L18)

### [06.2 · PostgreSQL — Эволюция схемы (5 Up-миграций) и Журнал Goose](previews/04-PostgreSQL-Schema.png)

goose.Up, типы дат, backfill, RLS и смена индекса, служебная таблица описана ниже.

[`cmd/exp-api/main.go:47–55`](../../cmd/exp-api/main.go#L47-L55) · [`migrations/00002_add_spent_at.sql:16–42`](../../migrations/00002_add_spent_at.sql#L16-L42) · [`migrations/00004_user_constraints.sql:4–18`](../../migrations/00004_user_constraints.sql#L4-L18) · [`migrations/00005_expenses_keyset_index.sql:5–6`](../../migrations/00005_expenses_keyset_index.sql#L5-L6) · [`go.mod:10`](../../go.mod#L10)

### [06.3 · PostgreSQL — 8 Прикладных Индексов и Механика Keyset](previews/04-PostgreSQL-Schema.png)

FilteredExpenses, построение next_cursor, getTransactions, B-tree и порядок чтения.

[`migrations/00005_expenses_keyset_index.sql:5–6`](../../migrations/00005_expenses_keyset_index.sql#L5-L6) · [`migrations/00003_api_tokens.sql:30`](../../migrations/00003_api_tokens.sql#L30) · [`internal/storage/expense_page.go:10–64`](../../internal/storage/expense_page.go#L10-L64) · [`frontend/src/api/api.js:196–201`](../../frontend/src/api/api.js#L196-L201) · [`migrations/00001_init.sql:7–23`](../../migrations/00001_init.sql#L7-L23) · [`migrations/00004_user_constraints.sql:10–11`](../../migrations/00004_user_constraints.sql#L10-L11)

### [06.4 · PostgreSQL — Repository → SQL → Tables (Полосы чтения)](previews/04-PostgreSQL-Schema.png)

GetUserByEmail, GetByHash, ListByUser, FilteredExpenses, Summary, DailyTotal, TopExpenses, Analytics.

[`internal/storage/UserRepo.go:25–35`](../../internal/storage/UserRepo.go#L25-L35) · [`internal/storage/token_repo.go:44–82`](../../internal/storage/token_repo.go#L44-L82) · [`internal/storage/expense_page.go:18–58`](../../internal/storage/expense_page.go#L18-L58) · [`internal/storage/PostgresRepo.go:99–150`](../../internal/storage/PostgresRepo.go#L99-L150) · [`internal/storage/analytics.go:15–78`](../../internal/storage/analytics.go#L15-L78)

### [06.5 · PostgreSQL — Запись, Атомарность и Границы Транзакций](previews/04-PostgreSQL-Schema.png)

Add, Delete, Update, Clear, Create, Revoke, Stats, analyticsQuery.

[`internal/storage/PostgresRepo.go:28–35`](../../internal/storage/PostgresRepo.go#L28-L35) · [`58–97`](../../internal/storage/PostgresRepo.go#L58-L97) · [`internal/storage/token_repo.go:33–38`](../../internal/storage/token_repo.go#L33-L38) · [`94–113`](../../internal/storage/token_repo.go#L94-L113) · [`internal/transport/handler.go:492–515`](../../internal/transport/handler.go#L492-L515) · [`internal/storage/analytics.go:15–78`](../../internal/storage/analytics.go#L15-L78)

## 07 · Authentication

### [07.1 · Authentication — Sequence: Регистрация и Вход](previews/05-Authentication.png)

- [`internal/transport/user_handler.go:52–206`](../../internal/transport/user_handler.go#L52-L206) — `generateCSRFToken` (32B hex), `isRequestHTTPS`, установка `token` (`HttpOnly`, `SameSite=Lax`) и `csrf_token`, `Register` (`:138`), `Login` (`:168`), `ForgotPassword` (`:124`).
- [`internal/service/user_service.go:27–85`](../../internal/service/user_service.go#L27-L85) — `bcrypt.GenerateFromPassword(DefaultCost)`, `bcrypt.CompareHashAndPassword`, `SessionTime = 30d`, `CreateJWT` (HS256).
- [`internal/storage/UserRepo.go:12–35`](../../internal/storage/UserRepo.go#L12-L35) — `CreateUser` (SQLSTATE `23505` → `ErrUserExists`), `GetUserByEmail`.

### [07.2 · Authentication — Защищённый Cookie-запрос + CSRF](previews/05-Authentication.png)

- [`frontend/src/api/api.js:82–166`](../../frontend/src/api/api.js#L82-L166) — `credentials: 'include'`, чтение cookie `csrf_token`, заголовок `X-CSRF-Token`, событие `auth:unauthorized` при 401.
- [`internal/transport/middleware.go:41–122`](../../internal/transport/middleware.go#L41-L122) — `AuthMiddleware` (`*jwt.SigningMethodHMAC`, `UsrContext`, без обращения к `users`), `CSRFMiddleware` (`crypto/subtle.ConstantTimeCompare`, пропуск GET/HEAD/OPTIONS и Bearer).

### [07.3 · Authentication — Bearer Token (Выдача, Проверка, Отзыв)](previews/05-Authentication.png)

- [`internal/transport/token_handler.go:58–156`](../../internal/transport/token_handler.go#L58-L156) — `RejectBearerAuth` (403), `Create` (`CreateTokenResponse` с однократным plaintext), `List`, `Revoke`.
- [`internal/service/token_service.go:33–88`](../../internal/service/token_service.go#L33-L88) — `generateToken` (32 случайных байта в Base64URL, префикс `ft_` добавляет Generate), `sha256.Sum256`, `Generate`, `Validate` (`GetByHash` + `TouchLastUsed`), `Revoke`.
- [`internal/storage/token_repo.go:33–132`](../../internal/storage/token_repo.go#L33-L132) — `Create`, `GetByHash` (`revoked_at IS NULL` без `user_id`), `ListByUser`, `Revoke` (`id`, `user_id`, `revoked_at IS NULL`), `TouchLastUsed` (`interval '10 minutes'`, по `id` без `user_id` и без проверки отзыва).
- [`migrations/00003_api_tokens.sql:7–30`](../../migrations/00003_api_tokens.sql#L7-L30) — обоснование SHA-256 vs bcrypt.

### [07.4 · Authentication — Logout, 401-поток и Изоляция данных](previews/05-Authentication.png)

- [`internal/transport/user_handler.go:194–206`](../../internal/transport/user_handler.go#L194-L206) — `Logout` (удаление cookies, без SQL).
- [`frontend/src/api/api.js:109–166`](../../frontend/src/api/api.js#L109-L166) — `req()` (401 → `auth:unauthorized`), подавление сетевых ошибок при `logout`.
- [`frontend/src/context/AuthContext.jsx:44–86`](../../frontend/src/context/AuthContext.jsx#L44-L86) — очистка профиля и `cacheClear()` на logout и 401.
- [`migrations/00004_user_constraints.sql:18`](../../migrations/00004_user_constraints.sql#L18) — `ALTER TABLE expenses DISABLE ROW LEVEL SECURITY`.

### [07.5 · Authentication — Хранение секретов, Ошибки и Самопроверка](previews/05-Authentication.png)

- [`internal/transport/ErrorHelpers.go:10–146`](../../internal/transport/ErrorHelpers.go#L10-L146), [`internal/service/user_service.go`](../../internal/service/user_service.go), [`internal/service/token_service.go`](../../internal/service/token_service.go), [`frontend/src/context/AuthContext.jsx`](../../frontend/src/context/AuthContext.jsx).

## 09 · Balance Calculation

### [09.1 · Balance Calculation — Семантика и Запросы при открытии](previews/06-Balance-and-Stats.png)

- [`frontend/src/App.jsx:24–32`](../../frontend/src/App.jsx#L24-L32) · [`150–164`](../../frontend/src/App.jsx#L150-L164) · [`258`](../../frontend/src/App.jsx#L258), [`frontend/src/components/Dashboard.jsx:28–38`](../../frontend/src/components/Dashboard.jsx#L28-L38) · [`58–96`](../../frontend/src/components/Dashboard.jsx#L58-L96), [`frontend/src/context/DisplayContext.jsx:23–40`](../../frontend/src/context/DisplayContext.jsx#L23-L40), [`frontend/src/hooks/useTransactions.js:60–73`](../../frontend/src/hooks/useTransactions.js#L60-L73) · [`121–133`](../../frontend/src/hooks/useTransactions.js#L121-L133), [`frontend/src/api/api.js:189–228`](../../frontend/src/api/api.js#L189-L228), [`frontend/src/lib/preferences.js:10`](../../frontend/src/lib/preferences.js#L10).
- [`internal/transport/handler.go:433–530`](../../internal/transport/handler.go#L433-L530) — при успешном старте с cookie четыре SQL на каждый вызов Stats и один на список. Всего пять или девять при загрузке двух месяцев.

### [09.2 · Balance Calculation — Расчёт Day/Week/Month и Пример](previews/06-Balance-and-Stats.png)

- [`frontend/src/components/Dashboard.jsx:58–96`](../../frontend/src/components/Dashboard.jsx#L58-L96) · [`321–334`](../../frontend/src/components/Dashboard.jsx#L321-L334) — расчёт `currentmonth`, `daily[today]`, недели `Пн..сегодня` по 1–2 ответам `/api/stats`.
- [`frontend/src/utils/currency.js:12–20`](../../frontend/src/utils/currency.js#L12-L20) · [`79–94`](../../frontend/src/utils/currency.js#L79-L94) — `Math.round(Math.abs(rub) * rate * 100) / 100`, fallback на `₽`.
- [`frontend/src/components/AnimatedTotal.jsx:15–36`](../../frontend/src/components/AnimatedTotal.jsx#L15-L36) — визуальная анимация 550 мс.
- Контрольный пример (ср `02.12.2026`, курс `0.01123 USD/RUB` → месяц `500 ₽`, неделя `900 ₽` / `$10.11`, день `200 ₽`) на вымышленных данных. Траты 400 ₽ 30 ноября, 300 ₽ 1 декабря, 125 ₽ и 75 ₽ 2 декабря.

### [09.3 · Balance Calculation — SQL, Типы данных, Валюта и Округление](previews/06-Balance-and-Stats.png)

- [`internal/transport/handler.go:237–275`](../../internal/transport/handler.go#L237-L275) · [`433–530`](../../internal/transport/handler.go#L433-L530) — `Summary` (`sum_usd = rate * float64(sum)` без округления, обязательный `RateCache`), `Stats` (4 SELECT без Tx).
- [`internal/storage/PostgresRepo.go:24–26`](../../internal/storage/PostgresRepo.go#L24-L26) · [`99–150`](../../internal/storage/PostgresRepo.go#L99-L150) — `monthRange`, `Summary`, `DailyTotal`, `TopExpenses`.
- [`internal/service/service.go:34–88`](../../internal/service/service.go#L34-L88) · [`104–129`](../../internal/service/service.go#L104-L129) · [`163`](../../internal/service/service.go#L163) — `ValidateDate` (`2020-01-01 UTC .. now+24h`), `AvgPerDay` (целочисленное деление).

### [09.4 · Balance Calculation — RateCache и Обновление после мутаций](previews/06-Balance-and-Stats.png)

- [`internal/service/rate_cache.go:11–76`](../../internal/service/rate_cache.go#L11-L76) — `Refresh`, `GetRate`, `Run` (12 ч, `sync.RWMutex`, сеть до `Lock`, сохранение старых курсов при явной ошибке).
- [`internal/service/exchange_service.go:19–24`](../../internal/service/exchange_service.go#L19-L24) · [`31–52`](../../internal/service/exchange_service.go#L31-L52) — `http.Client{Timeout: 10s}`, отсутствие проверки HTTP status и пустой map.
- [`cmd/exp-api/main.go:72–76`](../../cmd/exp-api/main.go#L72-L76) — запуск `go cache.Run(ctx)`.
- [`frontend/src/hooks/useTransactions.js:137–179`](../../frontend/src/hooks/useTransactions.js#L137-L179) — `finally load()` и рост `summaryRevision`.

### [09.5 · Balance Calculation — Причины задержек (Факты vs Гипотезы)](previews/06-Balance-and-Stats.png)

- Сводный анализ на базе [`internal/transport/handler.go:433–530`](../../internal/transport/handler.go#L433-L530), [`frontend/src/components/Dashboard.jsx`](../../frontend/src/components/Dashboard.jsx), [`frontend/src/hooks/useTransactions.js`](../../frontend/src/hooks/useTransactions.js), [`frontend/src/components/AnimatedTotal.jsx`](../../frontend/src/components/AnimatedTotal.jsx). Факты отделены от неизмеренных гипотез.

## 10 · Statistics and Reports

### [10.1 · Statistics & Reports — История и Keyset Pagination](previews/06-Balance-and-Stats.png)

- [`frontend/src/components/History.jsx:37–91`](../../frontend/src/components/History.jsx#L37-L91) · [`174–210`](../../frontend/src/components/History.jsx#L174-L210) · [`526–528`](../../frontend/src/components/History.jsx#L526-L528) — выбор локальной ленты vs `/api/expenses?from&to&limit=50`, локальный поиск.
- [`frontend/src/hooks/useExpensePage.js:5–77`](../../frontend/src/hooks/useExpensePage.js#L5-L77) — постраничная загрузка и дедупликация по `id`.
- [`frontend/src/components/TransactionPagination.jsx:18–35`](../../frontend/src/components/TransactionPagination.jsx#L18-L35) — `IntersectionObserver` (`280px`), пауза при ошибке.
- [`frontend/src/components/Stats.jsx:223–280`](../../frontend/src/components/Stats.jsx#L223-L280) — drill-down по `from, to, title, min_amount`.
- [`internal/storage/expense_page.go:10–64`](../../internal/storage/expense_page.go#L10-L64) — `FilteredExpenses`, `[from, to)`, `lower(btrim(title))`, `(spent_at, id) < cursor`, `LIMIT n+1`.

### [10.2 · Statistics & Reports — Дневные, Недельные, Месячные, Годовые](previews/06-Balance-and-Stats.png)

- [`frontend/src/components/History.jsx:37–210`](../../frontend/src/components/History.jsx#L37-L210), [`frontend/src/components/HistoryWeekView.jsx:85–108`](../../frontend/src/components/HistoryWeekView.jsx#L85-L108) · [`150–163`](../../frontend/src/components/HistoryWeekView.jsx#L150-L163) · [`364–366`](../../frontend/src/components/HistoryWeekView.jsx#L364-L366).
- [`internal/transport/handler.go:237–430`](../../internal/transport/handler.go#L237-L430), [`internal/storage/analytics.go:114–132`](../../internal/storage/analytics.go#L114-L132) (`DailyRange`), [`internal/storage/PostgresRepo.go:99–150`](../../internal/storage/PostgresRepo.go#L99-L150).

### [10.3 · Statistics & Reports — Единый CTE Snapshot /api/analytics](previews/06-Balance-and-Stats.png)

- [`internal/storage/analytics.go:15–111`](../../internal/storage/analytics.go#L15-L111) — `analyticsQuery` (`source NOT MATERIALIZED`, `month_rows MATERIALIZED`, `metrics`, `month_days`, `year_days`, `frequent MATERIALIZED`, `frequent_days`, `large`, `trend_months`, `top_rows`, `jsonb_build_object`, постобработка 6-месячного `trend` в Go).
- [`internal/transport/handler.go:630–656`](../../internal/transport/handler.go#L630-L656), [`internal/service/service.go:182–193`](../../internal/service/service.go#L182-L193).
- [Правила материализации CTE в PostgreSQL 15](https://www.postgresql.org/docs/15/queries-with.html#QUERIES-WITH-CTE-MATERIALIZATION) объясняют различие между source и month_rows.

### [10.4 · Statistics & Reports — Распределение вычислений PG → Go → React](previews/06-Balance-and-Stats.png)

- [`internal/storage/analytics.go:15–111`](../../internal/storage/analytics.go#L15-L111), [`internal/service/service.go`](../../internal/service/service.go), [`frontend/src/components/Stats.jsx:32–37`](../../frontend/src/components/Stats.jsx#L32-L37) · [`112–137`](../../frontend/src/components/Stats.jsx#L112-L137) · [`167–192`](../../frontend/src/components/Stats.jsx#L167-L192) (нули, проценты, `round(total/maxDay)`, прогноз `* daysInMonth` до округления, дни без трат без сегодня), [`frontend/src/utils/currency.js`](../../frontend/src/utils/currency.js).

### [10.5 · Statistics & Reports — Кеши, Инвалидация и Задержки](previews/06-Balance-and-Stats.png)

- [`frontend/src/hooks/useReports.js:5–39`](../../frontend/src/hooks/useReports.js#L5-L39) · [`65–115`](../../frontend/src/hooks/useReports.js#L65-L115) — in-memory `Map`, проверка смены дня/tz раз в 30с + `focus`/`pageshow`/`visibility`, переиспользование pending/ошибки, отсутствие TTL.
- [`frontend/src/hooks/useTransactions.js:8–9`](../../frontend/src/hooks/useTransactions.js#L8-L9) · [`34–74`](../../frontend/src/hooks/useTransactions.js#L34-L74) · [`85–110`](../../frontend/src/hooks/useTransactions.js#L85-L110) · [`137–179`](../../frontend/src/hooks/useTransactions.js#L137-L179) — `ft:cache:transactions-pages-v1` в `localStorage` без `userID`, сброс после мутации и рост `summaryRevision`.
- [`frontend/src/context/AuthContext.jsx:44–86`](../../frontend/src/context/AuthContext.jsx#L44-L86) — очистка кеша `cacheClear()`.

## 11 · Concurrency and Data Consistency

### [11.1 · Concurrency — Сценарий 1: Два пользователя и RateCache](previews/07-Concurrency-and-Risks.png)

AuthMiddleware, Update, RateCache.Run, Refresh, GetRate, TestRateCacheRace.

[`cmd/exp-api/main.go:67–99`](../../cmd/exp-api/main.go#L67-L99) · [`internal/transport/middleware.go:68–120`](../../internal/transport/middleware.go#L68-L120) · [`internal/service/rate_cache.go:23–76`](../../internal/service/rate_cache.go#L23-L76) · [`internal/service/rate_cache_test.go:48–97`](../../internal/service/rate_cache_test.go#L48-L97) · [`internal/storage/PostgresRepo.go:71–89`](../../internal/storage/PostgresRepo.go#L71-L89) · [`internal/storage/expense_page.go:18–42`](../../internal/storage/expense_page.go#L18-L42)

### [11.2 · Concurrency — Сценарий 2: Повторный POST (Идемпотентность)](previews/07-Concurrency-and-Risks.png)

PostExpense, ItemService.Add, PostgresRepo.Add, ограничения уникальности.

[`internal/transport/handler.go:140–164`](../../internal/transport/handler.go#L140-L164) · [`internal/service/service.go:70–89`](../../internal/service/service.go#L70-L89) · [`internal/storage/PostgresRepo.go:28–35`](../../internal/storage/PostgresRepo.go#L28-L35) · [`migrations/00004_user_constraints.sql:10–14`](../../migrations/00004_user_constraints.sql#L10-L14)

### [11.3 · Concurrency — Сценарий 3: Два PATCH одной строки и Гонка Bearer](previews/07-Concurrency-and-Risks.png)

ItemService.Update, PostgresRepo.Update, TokenService.Validate, Revoke, TouchLastUsed.

[`internal/storage/PostgresRepo.go:71–89`](../../internal/storage/PostgresRepo.go#L71-L89) · [`internal/service/service.go:104–129`](../../internal/service/service.go#L104-L129) · [`internal/service/token_service.go:59–75`](../../internal/service/token_service.go#L59-L75) · [`internal/storage/token_repo.go:44–55`](../../internal/storage/token_repo.go#L44-L55) · [`94–113`](../../internal/storage/token_repo.go#L94-L113) · [`125–132`](../../internal/storage/token_repo.go#L125-L132)

### [11.4 · Concurrency — Сценарии 4 и 5: Обрыв сети и Отмена HTTP](previews/07-Concurrency-and-Risks.png)

fetchWithDeadline, mutate, AuthMiddleware, FilteredExpenses, NewExchangeService, Shutdown.

[`frontend/src/api/api.js:82–126`](../../frontend/src/api/api.js#L82-L126) · [`frontend/src/hooks/useTransactions.js:137–151`](../../frontend/src/hooks/useTransactions.js#L137-L151) · [`internal/transport/middleware.go:81–82`](../../internal/transport/middleware.go#L81-L82) · [`118–119`](../../internal/transport/middleware.go#L118-L119) · [`internal/storage/expense_page.go:43–57`](../../internal/storage/expense_page.go#L43-L57) · [`cmd/exp-api/main.go:87–106`](../../cmd/exp-api/main.go#L87-L106) · [`internal/service/exchange_service.go:19–24`](../../internal/service/exchange_service.go#L19-L24) · [`internal/service/user_service.go:27–33`](../../internal/service/user_service.go#L27-L33) · [`54–65`](../../internal/service/user_service.go#L54-L65)

### [11.5 · Concurrency — Сценарий 6: Исчерпание подключений БД (Pool)](previews/07-Concurrency-and-Risks.png)

sql.Open, NewPostgresRepo, NewPostgresUserRepo, QueryContext, rows.Close.

[`cmd/exp-api/main.go:39–63`](../../cmd/exp-api/main.go#L39-L63) · [`internal/storage/db.go:5–15`](../../internal/storage/db.go#L5-L15) · [`internal/storage/expense_page.go:43–58`](../../internal/storage/expense_page.go#L43-L58)

## 12 · System Design and Scalability

### [12.1 · System Design — Part A: Current Architecture (SPOF и Узкие места)](previews/08-System-Design-Scale.png)

Compose, Stats, TopExpenses, analyticsQuery, mutate.

[`docker-compose.yml:1–59`](../../docker-compose.yml#L1-L59) · [`internal/transport/handler.go:433–528`](../../internal/transport/handler.go#L433-L528) · [`internal/service/service.go:151–160`](../../internal/service/service.go#L151-L160) · [`internal/storage/analytics.go:15–78`](../../internal/storage/analytics.go#L15-L78) · [`frontend/src/hooks/useTransactions.js:137–151`](../../frontend/src/hooks/useTransactions.js#L137-L151) · [`internal/service/rate_cache.go:37–76`](../../internal/service/rate_cache.go#L37-L76) · [`internal/service/token_service.go:59–75`](../../internal/service/token_service.go#L59-L75)

### [12.2 · System Design — Part B: Нагрузка 1k / 10k / 100k и Замеры](previews/08-System-Design-Scale.png)

Условия FilteredExpenses, вызовы Stats и выбор полей в Dashboard. Числа учебные.

[`internal/storage/expense_page.go:24–42`](../../internal/storage/expense_page.go#L24-L42) · [`internal/transport/handler.go:492–515`](../../internal/transport/handler.go#L492-L515) · [`frontend/src/components/Dashboard.jsx:72–94`](../../frontend/src/components/Dashboard.jsx#L72-L94)

### [12.3 · System Design — Part B: Целевая архитектура и Матрица решений](previews/08-System-Design-Scale.png)

Точки изменения при репликации процессов, наблюдаемости, кешировании и разделении чтений.

[`cmd/exp-api/main.go:47–90`](../../cmd/exp-api/main.go#L47-L90) · [`internal/service/rate_cache.go:23–75`](../../internal/service/rate_cache.go#L23-L75) · [`internal/storage/analytics.go:80–110`](../../internal/storage/analytics.go#L80-L110)

### [12.4 · System Design — Part B: PG Job Queue + Bounded Worker Pool](previews/08-System-Design-Scale.png)

Будущая инициализация worker pool, общий пул БД и отмена по сигналу.

[`cmd/exp-api/main.go:57–76`](../../cmd/exp-api/main.go#L57-L76) · [`99–106`](../../cmd/exp-api/main.go#L99-L106) · [`internal/storage/db.go:5–15`](../../internal/storage/db.go#L5-L15) · [`internal/service/rate_cache.go:57–75`](../../internal/service/rate_cache.go#L57-L75)

### [12.5 · System Design — Part B: Повтор после сбоя (Два эффекта)](previews/08-System-Design-Scale.png)

Предлагаемая транзакционная граница относительно текущих ItemService.Add и PostgresRepo.Add.

[`internal/service/service.go:70–89`](../../internal/service/service.go#L70-L89) · [`internal/storage/PostgresRepo.go:28–35`](../../internal/storage/PostgresRepo.go#L28-L35) · [`cmd/exp-api/main.go:99–106`](../../cmd/exp-api/main.go#L99-L106)

## Сверка маршрутов chi

В таблице приведены все пары метода и пути, найденные в трёх функциях регистрации. Колонка регистрации ведёт к вызову chi, колонка обработчика к его реализации. Глобальный [MyCors](../../internal/transport/middleware.go#L20-L39) завершает OPTIONS до маршрутизации. [Handler.Expenses](../../internal/transport/handler.go#L117-L138) не зарегистрирован. В группе с двумя способами входа проверка Bearer добавляет поиск в api_tokens и условное обновление last_used_at, в том числе для запросов без бизнес-SQL. Вход по cookie этого не требует.

| Метод и путь | Регистрация | Обработчик | Доступ |
| --- | --- | --- | --- |
| `GET /api/expenses` | [handler.go#99](../../internal/transport/handler.go#L99) | [Paginate](../../internal/transport/handler.go#L532) | cookie или Bearer |
| `GET /api/expenses/daily` | [handler.go#100](../../internal/transport/handler.go#L100) | [DailyTotal](../../internal/transport/handler.go#L307) | cookie или Bearer |
| `GET /api/expenses/top` | [handler.go#101](../../internal/transport/handler.go#L101) | [TopExpenses](../../internal/transport/handler.go#L379) | cookie или Bearer |
| `GET /api/stats` | [handler.go#102](../../internal/transport/handler.go#L102) | [Stats](../../internal/transport/handler.go#L433) | cookie или Bearer |
| `GET /api/analytics` | [handler.go#103](../../internal/transport/handler.go#L103) | [Analytics](../../internal/transport/handler.go#L630) | cookie или Bearer |
| `GET /api/rate` | [handler.go#104](../../internal/transport/handler.go#L104) | [Rate](../../internal/transport/handler.go#L277) | cookie или Bearer |
| `POST /api/expenses` | [handler.go#105](../../internal/transport/handler.go#L105) | [PostExpense](../../internal/transport/handler.go#L140) | cookie или Bearer |
| `GET /api/expenses/summary` | [handler.go#106](../../internal/transport/handler.go#L106) | [Summary](../../internal/transport/handler.go#L237) | cookie или Bearer |
| `POST /api/expenses/clear` | [handler.go#107](../../internal/transport/handler.go#L107) | [Clear](../../internal/transport/handler.go#L220) | cookie или Bearer |
| `DELETE /api/expenses/{id}` | [handler.go#108](../../internal/transport/handler.go#L108) | [DeleteExpenses](../../internal/transport/handler.go#L166) | cookie или Bearer |
| `PATCH /api/expenses/{id}` | [handler.go#109](../../internal/transport/handler.go#L109) | [PatchExpenses](../../internal/transport/handler.go#L189) | cookie или Bearer |
| `POST /api/v1/quick-add` | [handler.go#113](../../internal/transport/handler.go#L113) | [QuickAdd](../../internal/transport/quickadd_handler.go#L26) | cookie или Bearer |
| `POST /api/v1/tokens` | [token_handler.go#74](../../internal/transport/token_handler.go#L74) | [Create](../../internal/transport/token_handler.go#L80) | cookie |
| `GET /api/v1/tokens` | [token_handler.go#75](../../internal/transport/token_handler.go#L75) | [List](../../internal/transport/token_handler.go#L118) | cookie |
| `DELETE /api/v1/tokens/{id}` | [token_handler.go#76](../../internal/transport/token_handler.go#L76) | [Revoke](../../internal/transport/token_handler.go#L140) | cookie |
| `POST /api/register` | [user_handler.go#31](../../internal/transport/user_handler.go#L31) | [Register](../../internal/transport/user_handler.go#L138) | публичный |
| `POST /api/login` | [user_handler.go#32](../../internal/transport/user_handler.go#L32) | [Login](../../internal/transport/user_handler.go#L168) | публичный |
| `POST /api/logout` | [user_handler.go#33](../../internal/transport/user_handler.go#L33) | [Logout](../../internal/transport/user_handler.go#L194) | публичный |
| `POST /api/auth/forgot-password` | [user_handler.go#34](../../internal/transport/user_handler.go#L34) | [ForgotPassword](../../internal/transport/user_handler.go#L124) | публичный |

## Границы проверки и опорные источники

- Для 07.2 и 07.5 важны [правила отправки cookie SameSite=Lax и ограничения HttpOnly](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie). HttpOnly запрещает JavaScript читать JWT. Если скрипт уже выполняется в контексте приложения, он может отправлять запросы с cookie. Событие `auth:unauthorized` отправляет функция `req` при 401, если сигнал запроса не отменён.
- В 06.4, 06.5 и 09.3 показаны сокращённые SQL-шаблоны. Полная проекция RETURNING есть в указанных файлах. По [таблице агрегатных функций PostgreSQL 15](https://www.postgresql.org/docs/15/functions-aggregate.html) тип SUM(integer) — bigint. Тип отдельного расхода — integer. В Go поле суммы и результат Scan имеют тип int.
- На диаграммах последовательностей параллельные запросы пронумерованы для чтения. Порядок завершения HTTP-запросов между собой не фиксирован. Красные ветви показывают альтернативные исходы. Для моделирования конфликтов в 11.3 промежуточные вызовы Go опущены.

- Для 02 путь внутри контейнера определяет [конфигурация nginx](../../frontend/nginx.conf#L5-L10). [Правила proxy_pass при использовании переменных](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_pass) объясняют риск замены исходного URI фиксированным `/api/`. Маршрутизация внешнего VPS остаётся неизвестной.
- Для 04 и 11 использованы [жизненный цикл HTTP-сервера](https://pkg.go.dev/net/http#Server.Serve), [Request.Context](https://pkg.go.dev/net/http#Request.Context), [завершение HTTP-сервера](https://pkg.go.dev/net/http#Server.Shutdown), [предел открытых соединений](https://pkg.go.dev/database/sql#DB.SetMaxOpenConns) и [DBStats](https://pkg.go.dev/database/sql#DBStats). Лимиты и дедлайны за пределами приложения не установлены по исходникам.
- Для 06 версия Goose закреплена в [go.mod](../../go.mod#L10). У версии v3.27.3 проверены [имя служебной таблицы](https://github.com/pressly/goose/blob/v3.27.3/version.go#L42), [DDL для PostgreSQL](https://github.com/pressly/goose/blob/v3.27.3/internal/dialects/postgres.go#L19-L26), [настройка транзакции](https://github.com/pressly/goose/blob/v3.27.3/internal/sqlparser/parser.go#L112-L181) и [запись версии при применении миграции](https://github.com/pressly/goose/blob/v3.27.3/migration_sql.go#L27-L67). В пяти Up нет NO TRANSACTION. Служебная таблица учитывается отдельно от трёх прикладных.
- Для 06 и 11 использованы правила PostgreSQL 15 о [внешних ключах](https://www.postgresql.org/docs/15/ddl-constraints.html#DDL-CONSTRAINTS-FK), [порядке сканирования B-tree](https://www.postgresql.org/docs/15/indexes-ordering.html) и [видимости изменений при Read Committed](https://www.postgresql.org/docs/15/transaction-iso.html#XACT-READ-COMMITTED). Фактический уровень изоляции сеанса не проверялся. Наличие индекса не гарантирует выбор плана.
- Для 12 [SKIP LOCKED](https://www.postgresql.org/docs/15/sql-select.html#SQL-FOR-UPDATE-SHARE) подходит для конкурирующих потребителей задач. Обработка с повторами требует самостоятельной защиты от повторных эффектов. Описанные на холсте очередь, ключи повторов и уведомления отсутствуют в текущих миграциях.
