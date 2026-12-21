# Finance Tracker — Frontend

## Быстрый старт

```bash
npm install
npm run dev
```

## Макеты в Elyx

Открой папку `frontend` в Elyx. При первом запуске после клонирования выполни из неё

```bash
npm ci
npm run elyx:build
elyx .
```

- Начни с `elyx/overview.elyx`. Здесь видны основные переходы между мобильными экранами.
- В `elyx/screens/dashboard.elyx`, `history.elyx` и `stats.elyx` рядом показаны телефон 390 × 844 и десктоп 1440 × 900. Каждый экран отрисовывается как React-компонент. Чтобы увидеть содержимое ниже первого экрана, увеличь высоту слоя.
- В `elyx/screens/add-expense.elyx` собраны пустая мобильная форма, повтор расхода и форма для десктопа. Выбери слой `form` и поменяй `amount` или `description` в инспекторе.
- В `elyx/components/library.elyx` показаны строки расходов, заголовок и состояния кнопок. Другие экземпляры можно вставить через Insert из `elyx/components/Finance.jsx`.
- `elyx/Root.jsx` подключает Manrope и собранный Tailwind. После изменения только CSS запусти `npm run elyx:css`. Для постоянной пересборки используй `npm run elyx:css -- --watch`. Файл `elyx/app.css` генерируется локально.
- Палитра `elyx/tokens/colors.elyx` применяется к слоям Elyx. При изменении палитры в `src/index.css` обнови соответствующие токены вручную.

После изменений в React, включая классы Tailwind, запусти `npm run elyx:build`. Команда собирает стили и отдельный модуль `elyx/generated/screens.js`. Конфигурация `elyx/preview/vite.config.js` действует только на эту сборку. Она подключает тестовые данные из `e2e/fixtures.js`, фиксирует дату на 16 ноября 2026 года и показывает итоговые значения без анимации. Градиенты и SVG адаптированы к ограничениям рендера Elyx.

Макеты используют React-компоненты приложения с демонстрационными данными. Изменения props остаются в макете. Превью статическое, без запросов к API. В строках расходов Elyx 1.0.2 может отобразить `RUB` вместо `₽` и иначе рассчитать ширину `calc(100% + 16px)`. Формат суммы и интерактивное поведение проверяй в браузере.

Проверка из папки `frontend`

```bash
elyx diagnostics
elyx render elyx/screens/add-expense.elyx -o /tmp/finance-add-expense.png
```

## Переменные окружения

В файле `.env` укажи адрес твоего Go-бэкенда:

```
VITE_API_URL=http://localhost:8080
```

## Структура

```
src/
├── api/
│   └── api.js              # fetch-обёртки для Go REST API
├── components/
│   ├── Dashboard.jsx       # главный экран (день / неделя / месяц)
│   ├── History.jsx         # история с фильтром Day/Month/Year
│   ├── AddExpense.jsx      # экран добавления с нумпадом
│   └── BottomNav.jsx       # нижняя навигация
├── hooks/
│   └── useTransactions.js  # состояние транзакций + API-вызовы
├── utils/
│   └── format.js           # форматирование чисел, дат, приветствие
├── App.jsx
├── main.jsx
└── index.css
```

## Что ожидает бэкенд

`GET /transactions` → массив объектов:
```json
[{ "id": 1, "amount": 258, "description": "Coffee", "created_at": "2026-04-10T14:06:00Z" }]
```

`POST /transactions` → тело:
```json
{ "amount": 258, "description": "Coffee" }
```

`DELETE /transactions/:id` → 204 No Content

## Важно — CORS

Добавь в Go-бэкенд CORS middleware перед роутами:

```go
import "github.com/go-chi/cors"

r.Use(cors.Handler(cors.Options{
    AllowedOrigins: []string{"http://localhost:5173"},
    AllowedMethods: []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
    AllowedHeaders: []string{"Content-Type"},
}))
```
