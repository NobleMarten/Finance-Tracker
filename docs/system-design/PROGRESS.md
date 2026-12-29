# Finance Tracker · журнал работы

**28 декабря 2026 года.** Проверен срез `feat/infinite-scroll-history` от 25 декабря, коммит `1476e7c06fb179fe4fa2a1fb4b290052fd089d8c`.

[Начать здесь (карта 8 досок)](00-Start-Here.md) · [Указатель исходников](SOURCES.md)

## Итоговый формат (переработан по обратной связи)

Вместо одного перегруженного светлого холста из 45 кадров (`01.1`, `01.2` и т.д.) документация пересобрана в **8 отдельных, лёгких тёмных досок Excalidraw** (`#111318`, без пропусков в нумерации `01 → 08`, 1 тема = 1 экран):

| Доска | Элементов | Привязанных стрелок | Excalidraw CLI `--strict` | Превью |
|---|---:|---:|---|---|
| [01-Overview-and-Infra.excalidraw](01-Overview-and-Infra.excalidraw) | 62 | 7 / 7 | 0 ошибок · 0 предупреждений | [PNG](previews/01-Overview-and-Infra.png) |
| [02-Go-Backend.excalidraw](02-Go-Backend.excalidraw) | 62 | 7 / 7 | 0 ошибок · 0 предупреждений | [PNG](previews/02-Go-Backend.png) |
| [03-API-Endpoints.excalidraw](03-API-Endpoints.excalidraw) | 36 | 4 / 4 | 0 ошибок · 0 предупреждений | [PNG](previews/03-API-Endpoints.png) |
| [04-PostgreSQL-Schema.excalidraw](04-PostgreSQL-Schema.excalidraw) | 49 | 2 / 2 | 0 ошибок · 0 предупреждений | [PNG](previews/04-PostgreSQL-Schema.png) |
| [05-Authentication.excalidraw](05-Authentication.excalidraw) | 52 | 4 / 4 | 0 ошибок · 0 предупреждений | [PNG](previews/05-Authentication.png) |
| [06-Balance-and-Stats.excalidraw](06-Balance-and-Stats.excalidraw) | 49 | 4 / 4 | 0 ошибок · 0 предупреждений | [PNG](previews/06-Balance-and-Stats.png) |
| [07-Concurrency-and-Risks.excalidraw](07-Concurrency-and-Risks.excalidraw) | 53 | 3 / 3 | 0 ошибок · 0 предупреждений | [PNG](previews/07-Concurrency-and-Risks.png) |
| [08-System-Design-Scale.excalidraw](08-System-Design-Scale.excalidraw) | 69 | 6 / 6 | 0 ошибок · 0 предупреждений | [PNG](previews/08-System-Design-Scale.png) |
| **Всего** | **432** | **37 / 37** | **0 ошибок · 0 предупреждений** | **8 PNG** |

## Итерации визуальной проверки (тёмная версия)

1. **Проход 1:** Сгенерированы 8 досок и 8 PNG (`scale=2`). Excalidraw CLI `--strict` нашёл 38 мелких замечаний (`tight_text` на подложках стрелок, 1 пересечение подписи `HTTPS` на доске 01, 1 пересечение `CASCADE` на доске 04 и пересечение дуги `GET 12ч` через блок `frontend`). Все 8 PNG просмотрены визуально.
2. **Проход 2 (финальный):** Убраны тесные подложки стрелок и сырые обратные кавычки из текста, перемаршрутизирована дуга `GET 12ч` под `postgres:15`, расширены коридоры подписей на досках 01, 04 и 06. Повторный прогон `excalidraw check --strict` выдал **0 ошибок и 0 предупреждений** на всех 8 досках. Обновлённые PNG повторно проверены визуально.

## Проверенный охват кода

- **19 из 19** зарегистрированных API-маршрутов `chi` (4 публичных, 3 только Cookie, 5 запись, 7 чтение/отчёты) + отмечен незарегистрированный метод `Handler.Expenses`.
- **3 прикладные таблицы PostgreSQL** (`users`, `expenses`, `api_tokens`), 8 прикладных B-tree индексов, 5 SQL-миграций и служебная `goose_db_version`.
- Все локальные ссылки в `00-Start-Here.md`, `SOURCES.md` и `PROGRESS.md` проверены автоматически.

## Границы результата

- Проверены валидность JSON, привязки стрелок и локальный рендер через `@excalidraw/cli` (установлен изолированно в `/tmp/excalidraw-cli`, зависимости проекта не менялись).
- В живом Obsidian файлы не открывались. В JSON выставлено `appState.theme: "light"` + `viewBackgroundColor: "#111318"`, чтобы Excalidraw не инвертировал тёмную палитру обратно в белую.
- Данные основаны на статическом анализе кода (коммит `1476e7c`). Конфигурация внешнего VPS nginx, production-БД, реальные планы `EXPLAIN ANALYZE` и метрики p95 не исследовались.
- Исходный код приложения, зависимости, конфигурации, commit/push не затрагивались.
