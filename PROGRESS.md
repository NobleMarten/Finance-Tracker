# PROGRESS.md — Редизайн Finance Tracker (QuietGlass)

- **Ветка:** `feat/quiet-glass-redesign` (от `fix/frontend-iphone-performance` / `adf211e`)
- **Эталон дизайна:** `frontend/elyx/QuietGlass/` (исходные макеты Elyx сохраняются без изменений; проверено `elyx 1.0.2`, `0 errors, 0 warnings`)
- **Темы (`ft_theme`):** `a` (Океан), `b` (Закат), `c` (Лаванда), `d` (Вино)
- **Ограничения:** только `frontend/` и `PROGRESS.md`; Go-бэкенд, API, БД, Docker и инфраструктура не затрагиваются; без новых npm-зависимостей; без `push` / PR / деплоя.

---

## Статус этапов

- [x] **Этап 1. Аудит существующего фронтенда и проверка Elyx**
  - Проверен `elyx` CLI (`1.0.2`), `elyx diagnostics` (`0 errors, 0 warnings`), сняты референсы `home`, `currencyMenu`, `usd`, `weekPage`, `addExpense`, `dayDetail`, `themes` в `/tmp/quietglass-renders/`.
  - Выделены обязательные инварианты из `adf211e`: `useReports` (`useSyncExternalStore` без дублей и блокировок FX), `useKeyboardOverlay` + `repositionInputs={false}` + `hideCaret` на `AddExpense`, вложенный `Escape` и возврат фокуса в `ResponsiveSheet`/`DatePicker`, `touchAction: 'manipulation'` в `BottomNav`, отсутствие `backdrop-filter: blur` и бесконечных CSS-анимаций.
- [x] **Этап 2. Дизайн-система QuietGlass (4 темы `a/b/c/d`) и переиспользуемые компоненты**
  - Подключён `@fontsource/manrope/800.css` в `main.jsx` и `elyx/Root.jsx`.
  - Внедрены все 53 токена QuietGlass для тем `a` (Океан), `b` (Закат), `c` (Лаванда), `d` (Вино) в `index.css`, `lib/theme.js` и pre-paint скрипт `index.html`; удалены `backdrop-filter` и бесконечная анимация `mesh-drift`.
  - Созданы `utils/categoryIcon.js`, `utils/currency.js`, `components/MoneyAmount.jsx`, `context/DisplayContext.jsx`; обновлены `TxRow.jsx` и `BottomNav.jsx` (3 вкладки в капсуле QuietGlass).
  - Unit-тесты (`node --test src/utils/*.test.js`): 10/10 pass; `npm run lint`: 0 ошибок.
- [ ] **Этап 3. Главный экран (`Dashboard`)**
- [ ] **Этап 4. Переключение валют (`RUB` / `USD`) и режим приватности («глаз»)**
- [ ] **Этап 5. История операций: 4 режима (`День | Неделя | Месяц | Год`), недельный график и поиск**
- [ ] **Этап 6. Адаптация остальных экранов (формы, детализация дня, статистика, профиль, токены, авторизация)**
- [ ] **Этап 7. Оптимизация производительности и анимаций**
- [ ] **Этап 8. Тестирование, визуальная сверка (`320 / 390 / 430 / 1440 px`) и финальное ревью**

---

## Задачи для владельца (Backend / Go)

1. **Серверный подстрочный поиск по операциям (`GET /api/expenses`):**
   - **Текущее ограничение:** в `internal/storage/expense_page.go:32` параметр `title` фильтрует по строгому совпадению (`lower(btrim(title)) = $N`), которое используется для drill-down групп «Чаще всего» в `Stats`. Из-за этого фронтенд не может делать серверный поиск по подстроке по всей истории.
   - **Временное решение во фронтенде:** кнопка «Поиск» на Главной открывает панель поиска в «Истории» и фильтрует по подстроке все загруженные на клиенте операции (с возможностью подгружать более ранние страницы кнопкой «Загрузить ещё»).
   - **Что добавить в Go-бэкенде (для тебя в Mentor Mode):** отдельный query-параметр `q` (например, `title ILIKE '%' || $N || '%'` с экранированием `%`/`_`, обязательным `user_id = $1` и при росте таблицы — `pg_trgm` GIN-индексом по `title`), не ломая существующее точное совпадение `title`.

---

## Лог коммитов и проверок

*(заполняется по мере завершения этапов)*
