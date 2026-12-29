# Finance Tracker — Архитектура (8 понятных тёмных досок)

Вся архитектура проекта разбита на **8 отдельных лёгких досок Excalidraw** в тёмной теме.
Каждая доска — это **одна тема на одном экране**: без 45 фреймов в куче и без путаной нумерации `01.1 / 01.2`.

> [!TIP] Как открыть в Obsidian с тёмной темой
> Доски уже сделаны в тёмной палитре (`#111318`). Если плагин Excalidraw в Obsidian вдруг инвертирует их обратно в светлый цвет, переключи тему самой доски на **Light** (или выключи *Match Obsidian theme* в настройках плагина) — цвета сразу станут тёмными и комфортными для глаз.

---

## Порядок изучения (от простого к глубокому)

| № | Доска Excalidraw | О чём она (простыми словами) | Превью |
|---:|---|---|---|
| **01** | [[01-Overview-and-Infra.excalidraw\|01 · Обзор и Docker]] | Вся система целиком: браузер, iOS Shortcuts, внешний Nginx, 3 контейнера Docker и путь одного запроса. | [PNG](previews/01-Overview-and-Infra.png) |
| **02** | [[02-Go-Backend.excalidraw\|02 · Go Backend]] | Как запускается `main.go`, 4 слоя кода (`transport → service → storage → model`), ручной DI и маппинг ошибок. | [PNG](previews/02-Go-Backend.png) |
| **03** | [[03-API-Endpoints.excalidraw\|03 · Все 19 API-эндпоинтов]] | Единая карта всех 19 маршрутов `chi` по 4 группам доступа: публичные, только Cookie, запись и чтение. | [PNG](previews/03-API-Endpoints.png) |
| **04** | [[04-PostgreSQL-Schema.excalidraw\|04 · PostgreSQL и индексы]] | 3 таблицы (`users`, `expenses`, `api_tokens`), 5 миграций Goose, почему keyset-пагинация быстрее `OFFSET` и где нет транзакций. | [PNG](previews/04-PostgreSQL-Schema.png) |
| **05** | [[05-Authentication.excalidraw\|05 · Аутентификация]] | Сравнение двух режимов входа рядом: браузер (`HttpOnly JWT + CSRF`) и скрипты (`Bearer SHA-256`). | [PNG](previews/05-Authentication.png) |
| **06** | [[06-Balance-and-Stats.excalidraw\|06 · «Баланс» и статистика]] | Почему «баланс» — это сумма трат за период, живой числовой пример, `RateCache` (USD) и единый CTE `/api/analytics`. | [PNG](previews/06-Balance-and-Stats.png) |
| **07** | [[07-Concurrency-and-Risks.excalidraw\|07 · Конкурентность и сбои]] | Горутины, `RWMutex`, пул `*sql.DB` и 6 реальных сценариев (дубли `POST`, Lost Update, обрыв сети, исчерпание пула). | [PNG](previews/07-Concurrency-and-Risks.png) |
| **08** | [[08-System-Design-Scale.excalidraw\|08 · System Design и рост]] | Текущие SPOF, этапы роста `1k → 10k → 100k` и проектирование очереди задач на PostgreSQL (`SKIP LOCKED`) + Go Worker Pool. | [PNG](previews/08-System-Design-Scale.png) |

---

## Быстрые маршруты

- **Понять проект с нуля (20 минут):** `01 → 02 → 03 → 04`
- **Разобраться в логике приложения:** `05 → 06`
- **Подготовка к Go-собеседованию:** `02 → 04 → 07 → 08`

---

## Справочники

- [SOURCES.md](SOURCES.md) — точные ссылки на файлы и строки исходного кода (срез коммита `1476e7c`).
- [PROGRESS.md](PROGRESS.md) — статус проверок и ограничения.
